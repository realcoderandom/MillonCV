import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { DEFAULT_THEME, type Section } from '@/resume/model'
import { defineTemplate } from '../defineTemplate'
import { TemplatePaper } from '../TemplatePaper'

const metadata = { label: '测试模板', bestFor: '求职', description: '测试局部覆盖' }
const sections: Section[] = [
  { id: 'intro', type: 'basics', title: '个人信息', data: {
    name: '张三', title: '', summary: '', contact: { email: '', phone: '', location: '', website: '', github: '' },
  } },
  { id: 'work', type: 'experience', title: '工作经历', data: {
    items: [{ id: 'job', title: '公司', subtitle: '工程师', description: '', projects: [
      { id: 'project', title: '子项目', subtitle: '', description: '' },
    ] }],
  } },
  { id: 'school', type: 'education', title: '教育', data: { items: [] } },
]

describe('模板组合', () => {
  it('独立配置的侧栏和局部组件保留公共定位标记、子项目与其他分节', () => {
    const template = defineTemplate({
      ...metadata, id: 'sampleSide',
      sidebar: { defaultSectionTypes: ['experience'], defaultWidth: 35, position: 'right' },
      components: {
        Basics: ({ data }) => createElement('h1', { 'data-resume-field': 'name' }, '姓名 ' + data.name),
        ItemHeader: ({ item, sectionType }) => createElement('h3', { 'data-resume-field': 'title' }, sectionType + ' ' + item.title),
      },
    })
    expectTypeOf(template.id).toEqualTypeOf<'sampleSide'>()
    const html = renderToStaticMarkup(createElement(TemplatePaper, { template, sections, theme: DEFAULT_THEME }))
    expect(html).toContain('--sidebar-width:35%')
    expect(html).toContain('data-sidebar-position="right"')
    expect(html).toMatch(/resume-column-header.*data-resume-section="intro".*姓名 张三/)
    expect(html).toMatch(/resume-column-side.*data-resume-item="job".*item-head.*experience 公司/)
    expect(html).toMatch(/data-resume-project="project".*子项目.*resume-column-main.*data-resume-section="school"/)
  })

  it('普通单栏复用默认条目标题，自定义 Body 仍直接接收布局', () => {
    const single = defineTemplate({ ...metadata, id: 'sampleSingle' })
    const html = renderToStaticMarkup(createElement(single.Body, { sections }))
    expect(html).toContain(' — 工程师')
    expect(html).not.toContain('resume-columns')
    const custom = defineTemplate({
      ...metadata, id: 'sampleCustom',
      Body: ({ sections, layout }) => createElement('article', null, sections.length, layout?.order?.[0]),
    })
    expect(renderToStaticMarkup(createElement(custom.Body, { sections, layout: { order: ['school'] } }))).toBe('<article>3school</article>')
  })
})
