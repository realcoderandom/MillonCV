import { test, expect, openResume, seedStorage, switchMode } from './fixtures'

test('Markdown 多行缩进保留文字与反向选区，可原生撤销、重做', async ({ page }) => {
  await seedStorage(page)
  await openResume(page)
  await switchMode(page, 'Markdown')
  const source = page.getByRole('textbox', { name: 'Markdown 简历源码' })
  const original = await source.inputValue()
  const start = original.indexOf('TypeScript')
  const end = original.indexOf('React') + 'React'.length
  const expected = original.replace('- TypeScript\n- React', '  - TypeScript\n  - React')
  await source.focus()
  await source.evaluate((el: HTMLTextAreaElement, { start, end }) => el.setSelectionRange(start, end, 'backward'), { start, end })
  await source.press('Control+BracketRight')
  await expect(source).toHaveValue(expected)
  await expect.poll(() => source.evaluate((el: HTMLTextAreaElement) =>
    [el.selectionStart, el.selectionEnd, el.selectionDirection])).toEqual([start + 2, end + 4, 'backward'])
  await source.press('ControlOrMeta+z')
  await expect(source).toHaveValue(original)
  await source.press('ControlOrMeta+Shift+KeyZ')
  await expect(source).toHaveValue(expected)
  await switchMode(page, '模块编辑')
  await expect(page.getByRole('textbox', { name: '技能内容', exact: true })).toContainText('TypeScript')
  await expect(page.getByRole('textbox', { name: '技能内容', exact: true })).toContainText('React')
})
