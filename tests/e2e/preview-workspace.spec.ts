import type { Page } from '@playwright/test'
import { test, expect, openResume, readStoredState, resumeFixture, seedStorage, storedFixture, storedJson } from './fixtures'

async function openLongResume(page: Page) {
  const resume = resumeFixture()
  const work = resume.sections.find((section) => section.type === 'experience')!
  work.data.items[0].description = Array.from({ length: 90 }, (_, index) =>
    `- 第 ${index + 1} 项成果：负责架构设计与交付质量，持续完善用户体验。`,
  ).join('\n')
  await seedStorage(page, storedJson(storedFixture(resume)))
  await openResume(page)
  const pages = page.locator('#resume-print-root .pagedjs_page')
  await expect.poll(() => pages.count()).toBeGreaterThan(1)
  return pages.count()
}

test('768px 平板与手机首次打开使用单视图，预览后返回原字段', async ({ page, isMobile }) => {
  if (!isMobile) await page.setViewportSize({ width: 768, height: 1024 })
  await seedStorage(page)
  await openResume(page)
  const name = page.getByRole('textbox', { name: '姓名', exact: true })
  const preview = page.locator('.preview-pane')
  await expect(preview).toBeHidden()
  await expect(page.locator('.resize-handle')).toBeHidden()
  await name.focus()
  await page.getByRole('button', { name: '定位预览', exact: true }).click()
  await expect(page.locator('.editor-pane')).toBeHidden()
  await expect(preview).toBeVisible()
  await expect(page.frameLocator('iframe[title="简历分页预览"]').locator('.pagedjs_page')).toContainText('当前姓名')
  await page.getByRole('button', { name: '返回编辑', exact: true }).click()
  await expect(preview).toBeHidden()
  await expect(name).toBeFocused()
})

test('预览适宽、原大与全屏切换不改变 A4 分页和打印页数', async ({ page, isMobile }) => {
  const count = await openLongResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览', exact: true }).click()
  const frame = page.locator('iframe[title="简历分页预览"]')
  const width = () => frame.evaluate((el) => Math.round(el.getBoundingClientRect().width))
  const checkPageCount = async () => {
    await expect(frame.contentFrame().locator('.pagedjs_page')).toHaveCount(count)
    await expect(page.locator('#resume-print-root .pagedjs_page')).toHaveCount(count)
  }
  const zoom = page.getByRole('button', { name: '预览缩放', exact: true })
  const a4Width = Math.round(210 * 96 / 25.4)
  await expect.poll(width).toBeLessThan(a4Width)
  const fitWidth = await width()
  await zoom.click()
  await page.getByRole('button', { name: '100%', exact: true }).click()
  await expect.poll(width).toBe(a4Width)
  await checkPageCount()
  await zoom.click()
  await page.getByRole('button', { name: '适宽', exact: true }).click()
  await expect.poll(width).toBe(fitWidth)
  const fullscreen = page.getByRole('button', { name: '全屏预览', exact: true })
  await fullscreen.click()
  await expect(page.getByRole('button', { name: '退出全屏预览', exact: true })).toBeVisible()
  await expect(page.locator('.editor-pane')).toBeHidden()
  if (!isMobile) await expect.poll(width).toBeGreaterThan(fitWidth)
  await checkPageCount()
  await page.keyboard.press('Escape')
  await expect(fullscreen).toBeVisible()
  await expect.poll(width).toBe(fitWidth)
  if (!isMobile) {
    await page.getByRole('button', { name: '专注编辑', exact: true }).click()
    await expect(page.locator('.preview-pane')).toBeHidden()
    await page.getByRole('button', { name: '定位预览', exact: true }).click()
    await expect(page.locator('.editor-pane')).toBeVisible()
    await expect(fullscreen).toBeVisible()
    await expect.poll(width).toBe(fitWidth)
  }
  await checkPageCount()
})

test('定位到末页后手动向上滚动，再编辑不会重复跳回旧定位', async ({ page, isMobile }) => {
  // 触屏项目用横屏平板尺寸，让编辑和预览可以同时操作。
  if (isMobile) await page.setViewportSize({ width: 1180, height: 820 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLongResume(page)
  const pane = page.locator('.preview-scroll')
  const scrollTop = () => pane.evaluate((el) => el.scrollTop)
  await page.getByRole('textbox', { name: '技能内容', exact: true }).focus()
  await page.getByRole('button', { name: '定位预览', exact: true }).click()
  await expect.poll(scrollTop).toBeGreaterThan(600)
  const located = await scrollTop()
  await pane.hover({ position: { x: 5, y: 50 } })
  await page.mouse.wheel(0, -420)
  await expect.poll(scrollTop).toBeLessThan(located - 300)
  const manual = await scrollTop()
  await page.getByRole('textbox', { name: '姓名', exact: true }).fill('更新姓名')
  await expect(page.locator('#resume-print-root')).toContainText('更新姓名')
  // 等 React 提交新分页后的定位副作用完成，避免在发布打印快照的同一帧误判。
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  expect(Math.abs(await scrollTop() - manual)).toBeLessThan(50)
})

test('智能一页无法压缩时可查看跨页处，应用紧凑排版后可还原', async ({ page, isMobile }) => {
  const count = await openLongResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览', exact: true }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: '智能一页：未开启' }).click()
  const pages = page.locator('.page-count-button')
  await expect(pages).toHaveAccessibleName(new RegExp(`超出一页，保留 ${count} 页`))
  await pages.click()
  const details = page.getByRole('dialog', { name: '分页详情' })
  const previous = details.getByRole('button', { name: '上一页' })
  await expect(previous).toBeDisabled()
  await details.getByRole('button', { name: '下一页' }).click()
  await expect(pages).toHaveAccessibleName(/当前第 2 页/)
  await previous.click()
  await expect(pages).toHaveAccessibleName(/当前第 1 页/)
  await details.getByRole('button', { name: '查看跨页处' }).click()
  await expect(details).toBeHidden()
  await expect.poll(() => page.locator('.preview-scroll').evaluate((el) => el.scrollTop)).toBeGreaterThan(100)
  await pages.click()
  const theme = async () => (await readStoredState(page)).resumes[0].theme
  const original = await theme()
  await details.getByRole('button', { name: '使用紧凑排版' }).click()
  await expect.poll(theme).toMatchObject({ fontSize: 12, lineHeight: 1.4, margin: 28 })
  await details.getByRole('button', { name: '还原排版' }).click()
  await expect.poll(theme).toEqual(original)
  await expect(page.locator('#resume-print-root .pagedjs_page')).toHaveCount(count)
})

test('排版设置恢复默认时保留已选配色与照片尺寸', async ({ page, isMobile }) => {
  const resume = resumeFixture()
  const appearance = { primaryColor: '#0c7664', photoWidth: 108 }
  resume.theme = { ...resume.theme, ...appearance, fontSize: 16, margin: 48, lineHeight: 1.8, h1Size: 32 }
  await seedStorage(page, storedJson(storedFixture(resume)))
  await openResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览', exact: true }).click()
  await page.getByRole('button', { name: '排版', exact: true }).click()
  const settings = page.getByRole('dialog', { name: '排版设置' })
  const reset = settings.getByRole('button', { name: '恢复默认', exact: true })
  await reset.click()
  await expect(reset).toBeDisabled()
  await expect.poll(async () => (await readStoredState(page)).resumes[0].theme).toEqual({
    ...appearance, fontSize: 14, margin: 40, lineHeight: 1.6, fontFamily: 'sans',
  })
})

test('在末页由 125% 缩回适宽时，仍能读到最后一页', async ({ page, isMobile }) => {
  const count = await openLongResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览', exact: true }).click()
  const zoom = page.getByRole('button', { name: '预览缩放', exact: true })
  const scroll = page.locator('.preview-scroll')
  const pages = page.locator('.page-count-button')
  await zoom.click()
  await page.getByRole('button', { name: '125%', exact: true }).click()
  await scroll.evaluate(el => { el.scrollTop = el.scrollHeight })
  await expect(pages).toHaveAccessibleName(new RegExp(`当前第 ${count} 页`))
  await zoom.click()
  await page.getByRole('button', { name: '适宽', exact: true }).click()
  await expect.poll(() => scroll.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(3)
  await expect(pages).toHaveAccessibleName(new RegExp(`当前第 ${count} 页`))
})
