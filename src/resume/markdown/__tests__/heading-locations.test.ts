import { describe, expect, it } from 'vitest'
import { headingLocations, positionOfTarget, targetAtPosition } from '../headingLocations'
import { parseMarkdownWithDiagnostics } from '../parse'
import { createSourceDocument, parseSourceDocument, updateSourceDocument } from '../sourceDocument'

describe('文档和 Markdown 定位', () => {
  const text = [
    '## 工作经历', '### 平台公司', '#### 子项目：检索', '- 优化查找', '### 平台公司', '- 负责交付', '## 技能', '- 测试',
  ].join('\n\n')
  const { document, sections } = parseSourceDocument(updateSourceDocument(createSourceDocument([]), text), [])
  const locations = headingLocations('resume', document.bindings)
  const work = sections[0]
  if (work.type !== 'experience') throw new Error('缺少工作经历')
  const section = { resumeId: 'resume', sectionId: work.id }
  const first = { ...section, itemId: work.data.items[0].id }
  const project = { ...first, projectId: work.data.items[0].projects![0].id }

  it('以光标所在的标题块定位，进入同名条目或新章节时清除上一项的层级', () => {
    expect(targetAtPosition(locations, 0)).toEqual(section)
    expect(targetAtPosition(locations, text.indexOf('优化查找'))).toEqual(project)
    expect(targetAtPosition(locations, text.lastIndexOf('### 平台公司'))).toEqual({ ...section, itemId: work.data.items[1].id })
    expect(targetAtPosition(locations, text.length)).toEqual({ resumeId: 'resume', sectionId: sections[1].id })
    expect(targetAtPosition([], 0)).toBeNull()
  })

  it('从预览按 id 回到标题，删除后退回父级，不复用其他简历的位置', () => {
    expect(positionOfTarget(locations, { ...project, field: 'description' })).toBe(text.indexOf('#### 子项目'))
    expect(positionOfTarget(locations, { ...first, projectId: 'removed' })).toBe(text.indexOf('### 平台公司'))
    expect(positionOfTarget(locations, { ...section, itemId: 'removed' })).toBe(0)
    expect(positionOfTarget(locations, { ...first, resumeId: 'other' })).toBeNull()
    expect(positionOfTarget(locations, { ...first, sectionId: 'other' })).toBeNull()
  })

  it('文档新增标题可按顶层节点序号读取最终 id，忽略自定义内容中的小标题', () => {
    const indexes: [number, string][] = []
    const { sections } = parseMarkdownWithDiagnostics('## 荣誉\n\n### 奖项\n\n## 工作经历\n\n### 公司', [],
      ({ metadata }, index) => indexes.push([index, metadata.id]))
    const work = sections[1]
    if (work.type !== 'experience') throw new Error('缺少工作经历')
    expect(indexes).toEqual([[0, sections[0].id], [2, work.id], [3, work.data.items[0].id]])
  })
})
