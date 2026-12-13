import type { Locator } from '@playwright/test'
import { expect, openResume, readStoredState, resumeFixture, seedStorage, storedFixture, storedJson, switchMode, test } from './fixtures'

async function expectSidebar(paper: Locator, expectedWidth?: number) {
  await expect(paper).toHaveAttribute('data-layout', 'sidebar')
  const width = await paper.evaluate(el => el.style.getPropertyValue('--sidebar-width'))
  expect(width).toMatch(/^\d+(?:\.\d+)?%$/)
  if (expectedWidth !== undefined) expect(width).toBe(`${expectedWidth}%`)
  const columns = paper.locator('.resume-columns')
  // 小样只有经历和技能，模板默认侧栏若为其他类型，允许单栏占满。
  if (expectedWidth === undefined && await columns.getAttribute('data-resume-columns') === 'one') return
  await expect(columns).toHaveAttribute('data-resume-columns', 'two')
  const ratio = await columns.evaluate(el => {
    const side = el.querySelector('.resume-column-side')!.getBoundingClientRect()
    const main = el.querySelector('.resume-column-main')!.getBoundingClientRect()
    const right = el.closest('.resume')?.getAttribute('data-sidebar-position') === 'right'
    const separated = right ? side.left >= main.right - .1 : main.left >= side.right - .1
    return side.top === main.top && separated ? 100 * side.width / el.getBoundingClientRect().width : 0
  })
  expect(ratio).toBeCloseTo(parseFloat(width), 1)
}

test('键盘逐款试用，缩略图使用默认布局，分页遵循文档分栏并保留字段定位', async ({ page, isMobile }) => {
  const resume = resumeFixture()
  resume.layout = { regions: { skills: 'sidebar', experience: 'main' }, sidebarWidth: 39 }
  await seedStorage(page, storedJson(storedFixture(resume)))
  await openResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览' }).click()
  await page.getByRole('button', { name: /^模板：经典/ }).click()
  const cards = page.locator('.template-card')
  const trial = page.frameLocator('iframe[title="试用模板预览"]').locator('.resume').first()
  await expectSidebar(cards.locator('.resume.modern'), 30)
  await cards.first().press('Home')
  for (const card of await cards.all()) {
    await expect(card).toHaveAttribute('aria-pressed', 'true')
    const sample = card.locator('.resume')
    const { className, layout } = await sample.evaluate(el => ({ className: el.className, layout: el.dataset.layout }))
    await expect(trial).toContainClass(className)
    await expect(trial.locator('[data-resume-item="company"] [data-resume-field="title"]').first()).toContainText('平台公司')
    await expect(trial.locator('[data-resume-project="project"]')).toContainText('检索系统')
    if (layout === 'sidebar') {
      await expectSidebar(sample)
      await expectSidebar(trial, 39)
    } else {
      expect(layout).toBe('single')
      await expect(trial).toHaveAttribute('data-layout', 'single')
    }
    await card.press('ArrowRight')
  }
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true')
})

for (const [template, width] of [['tech', 30], ['twoColumn', 32]] as const) {
  test(`历史模板 ${template} 打开后仍按默认栏宽并排`, async ({ page, isMobile }) => {
    const resume = resumeFixture()
    resume.template = template
    await seedStorage(page, storedJson(storedFixture(resume)))
    await openResume(page)
    if (isMobile) await page.getByRole('button', { name: '定位预览' }).click()
    const paper = page.frameLocator('iframe[title="简历分页预览"]').locator(`.resume.${template}`)
    await expectSidebar(paper, width)
    await expect(paper.locator('.resume-column-side')).toContainText('TypeScript')
  })
}

test('模板试用只影响弹窗，取消和 Esc 保留正式预览、打印快照和已保存模板', async ({ page, isMobile }) => {
  const resume = resumeFixture()
  resume.templateThemeOverrides = { technicalCompact: { fontSize: 15, fontFamily: 'technical-print' } }
  await seedStorage(page, storedJson(storedFixture(resume)))
  await openResume(page)
  if (isMobile) await page.getByRole('button', { name: '定位预览' }).click()
  const trigger = page.getByRole('button', { name: /^模板：经典/ })
  const dialog = page.getByRole('dialog', { name: '选择模板' })
  const trial = page.frameLocator('iframe[title="试用模板预览"]')
  const live = page.frameLocator('iframe[title="简历分页预览"]')
  const print = page.locator('#resume-print-root')
  await expect(print.locator('.resume.classic')).toContainText('当前姓名')
  await trigger.click()
  const original = (await readStoredState(page)).resumes[0]
  await expect(dialog.getByRole('button', { name: '应用模板' })).toBeDisabled()
  const compact = dialog.getByRole('button', { name: /^技术精简，/ })
  await expect(compact.locator('.template-card-label small')).toHaveText('紧凑')
  await compact.click()
  await expect(compact).toHaveAttribute('aria-pressed', 'true')
  await expect(trial.locator('.resume.technicalCompact')).toContainText('当前姓名')
  await expect(dialog.locator('.template-summary')).toContainText('A4 · 1 页')
  await expect(print).toHaveCount(1)
  await expect(print.locator('.resume.classic')).toContainText('当前姓名')
  await expect(live.locator('.resume.classic')).toContainText('当前姓名')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await trigger.click()
  await dialog.getByRole('button', { name: /^现代，/ }).click()
  await dialog.getByRole('button', { name: '取消' }).click()
  await expect(trigger).toBeFocused()
  await page.reload()
  await expect(page.locator('#resume-print-root .resume.classic')).toContainText('当前姓名')
  expect((await readStoredState(page)).resumes[0]).toEqual(original)
})

test('试用读取最新草稿并显示真实页数，应用后预览和打印使用同一版式', async ({ page, isMobile }) => {
  const resume = resumeFixture()
  const experience = resume.sections.find(section => section.type === 'experience')!
  experience.data.items[0].description = Array.from({ length: 50 }, (_, i) => `- 第 ${i + 1} 项成果，负责架构设计与交付流程。`).join('\n')
  await seedStorage(page, storedJson(storedFixture(resume)))
  await openResume(page)
  await switchMode(page, 'Markdown')
  const source = page.getByRole('textbox', { name: 'Markdown 简历源码' })
  await source.fill((await source.inputValue()).replace('# 当前姓名', '# 最新草稿姓名'))
  if (isMobile) await page.getByRole('button', { name: '定位预览' }).click()
  await page.getByRole('button', { name: /^模板：经典/ }).click()
  const dialog = page.getByRole('dialog', { name: '选择模板' })
  await dialog.getByRole('button', { name: /^现代，/ }).click()
  const apply = dialog.getByRole('button', { name: '应用模板' })
  await expect(apply).toBeEnabled()
  const trial = page.locator('iframe[title="试用模板预览"]')
  await expect(trial.contentFrame().locator('.resume.modern').first()).toContainText('最新草稿姓名')
  const pages = await trial.contentFrame().locator('.pagedjs_page').count()
  expect(pages).toBeGreaterThan(1)
  await expect(dialog.locator('.template-summary')).toContainText(`A4 · ${pages} 页`)
  await dialog.getByRole('button', { name: '100%' }).click()
  await expect.poll(() => trial.evaluate(el => Math.round(el.getBoundingClientRect().width))).toBe(794)
  await expect(apply).toBeInViewport()
  await apply.click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^模板：现代/ })).toBeVisible()
  const print = page.locator('#resume-print-root')
  await expect(print.locator('.resume.modern').first()).toContainText('最新草稿姓名')
  await expect(print.locator('.pagedjs_page')).toHaveCount(pages)
  await expect.poll(async () => (await readStoredState(page)).resumes[0].template).toBe('modern')
})
