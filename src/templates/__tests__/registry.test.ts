import { describe, expect, expectTypeOf, it } from 'vitest'
import { clampSidebarWidth } from '@/resume/layout'
import { getTemplate, LEGACY_TEMPLATES, normalizeTemplateId, TEMPLATE_LABELS, TEMPLATES, type TemplateId, type TemplatePlugin } from '../registry'

const registered: TemplatePlugin<TemplateId>[] = [...TEMPLATES, ...LEGACY_TEMPLATES]

describe('模板目录与历史兼容', () => {
  it('模板 id 保持字面量类型，在可选与历史模板中均不重复', () => {
    expectTypeOf<TemplateId>().not.toEqualTypeOf<string>()
    expectTypeOf<'classic'>().toExtend<TemplateId>()
    const ids = registered.map((template) => template.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(TEMPLATE_LABELS).sort()).toEqual(ids.sort())
  })

  it.each(registered)('$id 的渲染器、展示信息与默认布局有效', (template) => {
    const { id, label, bestFor, description, sidebar } = template
    expect(getTemplate(id)).toBe(template)
    expect(normalizeTemplateId(id)).toBe(id)
    expect(TEMPLATE_LABELS[id]).toBe(label)
    expect(id).toMatch(/^[a-zA-Z][\w-]*$/)
    expect(id).not.toBe('resume')
    for (const text of [label, bestFor, description]) expect(text.trim()).not.toBe('')
    if (template.badge !== undefined) expect(template.badge.trim()).not.toBe('')
    expect(template.Body).toBeTruthy()
    if (sidebar) expect(clampSidebarWidth(sidebar.defaultWidth)).toBe(sidebar.defaultWidth)
  })

  it('保留基础版式，已下架的模板仍能读取且不进入选择器', () => {
    expect(TEMPLATES.map(({ id }) => id)).toEqual(expect.arrayContaining(['classic', 'technicalCompact', 'modern']))
    expect(LEGACY_TEMPLATES.map(({ id }) => id)).toEqual(expect.arrayContaining(['creative', 'tech', 'flat', 'twoColumn', 'dark']))
    expect(TEMPLATE_LABELS.technicalCompact).toBe('技术精简')
  })

  it('旧模板标识仅作为读取别名，不进入模板清单与标签映射', () => {
    expect(getTemplate('asu')).toBe(getTemplate('technicalCompact'))
    expect(normalizeTemplateId('asu')).toBe('technicalCompact')
    expect(TEMPLATE_LABELS).not.toHaveProperty('asu')
  })

  it.each(['', 'unknown template'])('未知输入 %j 始终回退经典，不依赖模板排列顺序', (id) => {
    expect(getTemplate(id)).toBe(getTemplate('classic'))
    expect(normalizeTemplateId(id)).toBe('classic')
  })
})
