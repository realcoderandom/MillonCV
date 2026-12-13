import { SidebarBody, SingleColumnBody } from './rendering'
import type { TemplateBodyProps, TemplateComponents, TemplatePlugin } from './types'
import type { ThemeConfig } from '@/resume/model'

type TemplateDefinition<Id extends string> = Omit<TemplatePlugin<Id>, 'Body' | 'themeScope' | 'defaultTheme'> & (
  | { Body?: never; components?: TemplateComponents }
  | { Body: TemplatePlugin['Body']; components?: never }
) & (
  | { themeScope?: 'document'; defaultTheme?: Pick<ThemeConfig, 'primaryColor'> }
  | { themeScope: 'template'; defaultTheme?: Partial<ThemeConfig> }
)

// 在模板模块加载时生成一次 Body，保证预览更新时组件引用稳定。
export function defineTemplate<Id extends string>({ Body, components, ...plugin }: TemplateDefinition<Id>): TemplatePlugin<Id> {
  const { sidebar } = plugin
  function StandardBody(props: TemplateBodyProps) {
    return sidebar
      ? <SidebarBody {...props} sidebarTypes={sidebar.defaultSectionTypes} components={components} />
      : <SingleColumnBody sections={props.sections} components={components} />
  }
  return { ...plugin, Body: Body ?? StandardBody }
}
