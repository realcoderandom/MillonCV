import { readFile } from 'node:fs/promises'
import { test, expect, openResume, readStoredState, seedStorage, STORAGE_KEY, switchMode } from './fixtures'

for (const mode of ['Markdown', '文档编辑'] as const) {
  test(`${mode} 保存失败后立即导出和重试均包含最后输入`, async ({ page }) => {
    await page.clock.install()
    await seedStorage(page)
    await openResume(page)
    await page.evaluate((key) => {
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = function (this: Storage, name: string, value: string) {
        if (this === localStorage && name === key) throw new DOMException('存储空间不足', 'QuotaExceededError')
        write.call(this, name, value)
      }
      Reflect.set(window, '__restoreStorageWrites', () => { Storage.prototype.setItem = write })
    }, STORAGE_KEY)
    await page.getByRole('textbox', { name: '姓名', exact: true }).fill('尚未保存')
    await switchMode(page, mode)
    const source = page.getByRole('textbox', { name: 'Markdown 简历源码' })
    const heading = page.getByRole('textbox', { name: '富文本简历编辑器' }).locator('h1')
    if (mode === 'Markdown') await expect(source).toHaveValue(/^# 尚未保存\n/)
    else await expect(heading).toHaveText('尚未保存')
    const banner = page.getByRole('alert').filter({ hasText: '无法保存到当前浏览器' })
    await expect(banner).toBeVisible()
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
    const changeName = async (name: string) => {
      if (mode === 'Markdown') await source.fill((await source.inputValue()).replace(/^# .*/, `# ${name}`))
      else await heading.fill(name)
    }

    // 整个流程不推进 400ms 草稿解析或 500ms 存储计时器。
    await changeName('抢救导出前的输入')
    const downloadPromise = page.waitForEvent('download')
    await banner.getByRole('button', { name: '导出当前内容' }).click()
    const download = await downloadPromise
    expect(await readFile(await download.path(), 'utf8')).toContain('# 抢救导出前的输入')
    await expect(banner).toBeVisible()
    expect((await readStoredState(page)).resumes[0].sections[0]).toMatchObject({ data: { name: '当前姓名' } })

    await changeName('重试保存前的输入')
    await page.evaluate(() => Reflect.get(window, '__restoreStorageWrites')())
    await banner.getByRole('button', { name: '重试保存' }).click()
    await expect(banner).toBeHidden()
    expect((await readStoredState(page)).resumes[0].sections[0]).toMatchObject({ data: { name: '重试保存前的输入' } })
  })
}

test('模块调序与紧接的输入可分步撤销、重做，继续编辑清空重做栈', async ({ page }) => {
  await page.clock.install()
  await seedStorage(page)
  await openResume(page)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000))
  const firstAfterBasics = page.locator('.module-editor-scroll .module-detail').nth(1)
  const name = page.getByRole('textbox', { name: '姓名', exact: true })
  const history = page.getByRole('group', { name: '表单撤销与重做' })
  const undo = history.getByRole('button', { name: '撤销', exact: true })
  const redo = history.getByRole('button', { name: '重做', exact: true })
  await page.locator('#module-panel-skills').getByRole('button', { name: '模块：技能更多操作' }).click()
  await page.getByRole('menuitem', { name: '上移模块：技能' }).click()
  await expect(firstAfterBasics).toHaveAttribute('data-section-id', 'skills')
  await name.fill('排序后输入')
  await undo.click()
  await expect(name).toHaveValue('当前姓名')
  await expect(firstAfterBasics).toHaveAttribute('data-section-id', 'skills')
  await expect(redo).toBeEnabled()
  await undo.click()
  await expect(firstAfterBasics).toHaveAttribute('data-section-id', 'experience')
  await expect(undo).toBeDisabled()
  await redo.click()
  await expect(firstAfterBasics).toHaveAttribute('data-section-id', 'skills')
  await expect(name).toHaveValue('当前姓名')
  await redo.click()
  await expect(name).toHaveValue('排序后输入')
  await expect(redo).toBeDisabled()
  await undo.click()
  await name.fill('新的编辑')
  await expect(redo).toBeDisabled()
  await page.clock.runFor(1000)
  const saved = (await readStoredState(page)).resumes[0]
  expect(saved.layout?.order).toEqual(['basics', 'skills', 'experience'])
  expect(saved.sections[0]).toMatchObject({ data: { name: '新的编辑' } })
})
