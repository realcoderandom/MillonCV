import { describe, expect, it } from 'vitest'
import { createSourceDocument, parseSourceDocument, type SourceDocument } from '@/resume/markdown/sourceDocument'
import type { Section } from '@/resume/model'
import { indentSelection } from '../source/indentSelection'

describe('源码缩进', () => {
  const source: SourceDocument = { text: '甲乙\n丙丁\n戊己', bindings: [] }

  it('无选区时在光标处插入两个空格，单行选择时缩进整行', () => {
    const cursor = indentSelection(source, { start: 1, end: 1 })
    expect(cursor.document.text).toBe('甲  乙\n丙丁\n戊己')
    expect(cursor.selection).toEqual({ start: 3, end: 3 })
    const partial = indentSelection(source, { start: 1, end: 2 })
    expect(partial.document.text).toBe('  甲乙\n丙丁\n戊己')
    expect(partial.document.text.slice(partial.selection.start, partial.selection.end)).toBe('乙')
  })

  it('保留选中行的换行符，范围刚好停在下一行行首时不多缩进', () => {
    const result = indentSelection(source, { start: 1, end: 6 })
    expect(result.document.text).toBe('  甲乙\n  丙丁\n戊己')
    expect(result.document.text.slice(result.selection.start, result.selection.end)).toBe('乙\n  丙丁\n')
    expect(source.text.slice(0, result.from) + result.replacement + source.text.slice(result.to)).toBe(result.document.text)
  })

  it('跨越多个标题时保留隐藏标识，自定义名称不会改变模块类型或条目归属', () => {
    const sections: Section[] = [
      { id: 'jobs', type: 'experience', title: '时间轴', data: { items: [
        { id: 'a', title: '甲', subtitle: '负责人', description: '- 内容', projects: [
          { id: 'project', title: '研发', subtitle: '开发', description: '- 项目' },
        ] },
      ] } },
      { id: 'tools', type: 'skills', title: '工具箱', data: { content: '排版' } },
    ]
    const original = createSourceDocument(sections)
    const result = indentSelection(original, { start: 2, end: original.text.indexOf('## 工具箱') })
    expect(result.document.bindings.map((entry) => entry.metadata)).toEqual(original.bindings.map((entry) => entry.metadata))
    expect(parseSourceDocument(result.document, sections).sections).toMatchObject([
      { id: 'jobs', type: 'experience', data: { items: [{ id: 'a', projects: [{ id: 'project' }] }] } },
      { id: 'tools', type: 'skills' },
    ])
  })
})
