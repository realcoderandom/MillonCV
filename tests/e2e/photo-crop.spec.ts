import type { Page } from '@playwright/test'
import { expect, openResume, readStoredState, resumeFixture, seedStorage, storedFixture, storedJson, test } from './fixtures'

// 浏览器现场生成双色色块。中间颜色识别原图，边缘白条用来确认裁切确实改变了结果。
async function photoFile(page: Page, color: 'red' | 'blue') {
  const data = await page.evaluate(fill => {
    const canvas = document.createElement('canvas')
    canvas.width = 112
    canvas.height = 144
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 112, 144)
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 18, 144)
    return canvas.toDataURL().split(',')[1]
  }, color)
  return { name: `original-${color}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

async function openWithPhoto(page: Page) {
  const state = storedFixture()
  state.resumes.push({ ...resumeFixture('第二人', 'alternate'), name: '第二份简历' })
  await seedStorage(page, storedJson(state))
  await openResume(page)
  const portrait = page.locator('.module-portrait-button img')
  await page.locator('.module-photo-field input[type=file]').setInputFiles(await photoFile(page, 'red'))
  await expect(portrait).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  const panel = page.getByRole('dialog', { name: '证件照设置' })
  const zoom = panel.getByRole('slider', { name: '缩放', exact: true })
  const input = panel.locator('input[type=file]')
  return { portrait, panel, zoom, input }
}

// 只拦住下一次解码的返回值，确保移除照片或恢复历史发生在旧请求提交前。
async function holdNextPhoto(page: Page) {
  const gate = await page.evaluateHandle(() => {
    let release!: () => void
    let ready!: () => void
    const pause = new Promise<void>(resolve => { release = resolve })
    const decoded = new Promise<void>(resolve => { ready = resolve })
    window.createImageBitmap = new Proxy(window.createImageBitmap, {
      async apply(original, context, args) {
        window.createImageBitmap = original
        const bitmap = await Reflect.apply(original, context, args)
        ready()
        await pause
        return bitmap
      },
    })
    return { decoded, release }
  })
  return {
    ready: () => gate.evaluate(({ decoded }) => decoded),
    release: async () => {
      await gate.evaluate(({ release }) => {
        release()
        return new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
      })
      await gate.dispose()
    },
  }
}

test('头像与预览共享原图，跨入口换图后裁切新照片，仅压缩结果落盘', async ({ page, isMobile }) => {
  const { portrait, zoom, input, panel } = await openWithPhoto(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览' }).click()
  await page.getByRole('button', { name: '照片', exact: true }).click()
  await expect(zoom).toHaveValue('1')
  await zoom.press('ArrowRight')
  await expect(zoom).toHaveValue('1.05')
  await expect(zoom).toBeEnabled()
  const red = await portrait.getAttribute('src')
  await input.setInputFiles(await photoFile(page, 'blue'))
  await expect(portrait).not.toHaveAttribute('src', red!)
  await expect(zoom).toHaveValue('1')
  await page.keyboard.press('Escape')
  if (isMobile) await page.getByRole('button', { name: '返回编辑' }).click()
  await portrait.click()
  await expect(zoom).toHaveValue('1')
  const blue = await portrait.getAttribute('src')
  await zoom.press('ArrowRight')
  await expect(portrait).not.toHaveAttribute('src', blue!)
  const centerIsBlue = await portrait.evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.drawImage(image, 0, 0, 10, 10)
    const [r, , b] = ctx.getImageData(5, 5, 1, 1).data
    return b > 200 && r < 50
  })
  expect(centerIsBlue).toBe(true)
  const photo = await portrait.getAttribute('src')
  await expect.poll(async () => (await readStoredState(page)).resumes[0].sections[0]).toMatchObject({ data: { photo } })
  expect(JSON.stringify(await readStoredState(page))).not.toMatch(/original-(red|blue)\.png|data:image\/png/)
  await page.reload()
  await expect(portrait).toHaveAttribute('src', photo!)
  await portrait.click()
  await expect(panel).toContainText('请再次上传原图')
  await expect(zoom).toHaveCount(0)
})

test('恢复历史照片使原图和未完成的裁切失效', async ({ page }) => {
  const { portrait, panel, input, zoom } = await openWithPhoto(page)
  const red = await portrait.getAttribute('src')
  await portrait.click()
  await input.setInputFiles(await photoFile(page, 'blue'))
  await expect(portrait).not.toHaveAttribute('src', red!)
  const gate = await holdNextPhoto(page)
  await zoom.press('ArrowRight')
  await gate.ready()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '查看自动快照' }).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '恢复', exact: true }).first().click()
  await expect(portrait).toHaveAttribute('src', red!)
  await gate.release()
  await page.keyboard.press('Escape')
  await expect(portrait).toHaveAttribute('src', red!)
  await portrait.click()
  await expect(panel).toContainText('请再次上传原图')
  await expect(zoom).toHaveCount(0)
})

test('切换简历释放原图，移除照片后忽略晚到的换图结果', async ({ page }) => {
  const { portrait, panel, input, zoom } = await openWithPhoto(page)
  const switcher = page.getByRole('button', { name: /^当前简历：/ })
  await switcher.click()
  await page.getByRole('button', { name: '第二份简历', exact: true }).click()
  await expect(portrait).toHaveCount(0)
  await switcher.click()
  await page.getByRole('button', { name: '回归简历', exact: true }).click()
  await portrait.click()
  await expect(panel).toContainText('请再次上传原图')
  await expect(zoom).toHaveCount(0)
  const gate = await holdNextPhoto(page)
  await input.setInputFiles(await photoFile(page, 'blue'))
  await gate.ready()
  await panel.getByRole('button', { name: '移除照片' }).click()
  await gate.release()
  await expect(portrait).toHaveCount(0)
  await expect(page.getByRole('button', { name: '添加证件照' })).toBeVisible()
})
