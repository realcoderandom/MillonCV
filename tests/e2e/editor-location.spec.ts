import { test, expect, openResume, seedStorage, switchMode } from './fixtures'

for (const mode of ['Markdown', '文档编辑'] as const) {
  test(`${mode} 按光标定位子项目，点击预览返回同一编辑模式的条目`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await seedStorage(page)
    await openResume(page)
    await page.getByRole('textbox', { name: '姓名', exact: true }).focus()
    await switchMode(page, mode)
    const source = page.getByRole('textbox', { name: 'Markdown 简历源码' })
    const rich = page.getByRole('textbox', { name: '富文本简历编辑器' })
    if (mode === 'Markdown') {
      await expect(source).toBeFocused()
      await source.evaluate((el: HTMLTextAreaElement) => {
        const offset = el.value.indexOf('实现检索与重排')
        el.setSelectionRange(offset, offset)
      })
      await source.press('ArrowRight')
    } else {
      await expect(rich).toBeFocused()
      await rich.getByText('实现检索与重排', { exact: true }).click()
    }
    await page.getByRole('button', { name: '定位预览', exact: true }).click()
    const frame = page.locator('iframe[title="简历分页预览"]')
    const preview = frame.contentFrame()
    await expect(preview.locator('[data-resume-project="project"]')).toHaveAttribute('data-resume-highlight', '')
    // Playwright 的嵌套点击未计入 iframe 外层的缩放，按真实窗口坐标点击标题。
    const point = await frame.evaluate((iframe: HTMLIFrameElement) => {
      const title = iframe.contentDocument!.querySelector('[data-resume-item="company"] h3[data-resume-field="title"]')!
      const rect = title.getBoundingClientRect()
      const outer = iframe.getBoundingClientRect()
      const scale = outer.width / iframe.offsetWidth
      return { x: outer.left + (rect.left + 10) * scale, y: outer.top + (rect.top + rect.height / 2) * scale }
    })
    if (isMobile) await page.touchscreen.tap(point.x, point.y)
    else await page.mouse.click(point.x, point.y)
    await expect(page.getByRole('button', { name: `编辑模式：${mode}`, exact: true })).toBeVisible()
    if (mode === 'Markdown') {
      await expect(source).toBeFocused()
      await expect.poll(() => source.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionStart + 4))).toBe('平台公司')
    } else {
      await expect(rich).toBeFocused()
      await expect.poll(() => rich.evaluate((el) => el.querySelector('h3')?.contains(document.getSelection()?.anchorNode ?? null))).toBe(true)
    }
  })
}

test('源码新增标题后立即定位，预览使用刚提交的新章节', async ({ page }) => {
  await seedStorage(page)
  await openResume(page)
  await switchMode(page, 'Markdown')
  const source = page.getByRole('textbox', { name: 'Markdown 简历源码' })
  await source.fill(`${await source.inputValue()}\n\n## 证书\n\n- 新增认证`)
  await page.getByRole('button', { name: '定位预览', exact: true }).click()
  const preview = page.frameLocator('iframe[title="简历分页预览"]')
  await expect(preview.locator('[data-resume-highlight]')).toContainText('新增认证')
})
