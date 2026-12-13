import type { ComponentType } from 'react'
import type { BasicsData, DatedItem, ItemSection, ResumeLayout, Section, SectionType, ThemeConfig } from '@/resume/model'

export interface TemplateBodyProps {
  sections: Section[]
  layout?: ResumeLayout
}

export interface ItemHeaderProps {
  item: DatedItem
  sectionType: ItemSection['type']
}

// 只替换内容，分节、条目和标题行的定位与分页容器仍由公共组件维护。
export interface TemplateComponents {
  Basics?: ComponentType<{ data: BasicsData }>
  ItemHeader?: ComponentType<ItemHeaderProps>
}

// 插件契约独立于注册表；新增模板保留自己的 id 字面量，再在注册表登记。
export interface TemplatePlugin<Id extends string = string> {
  id: Id
  label: string
  bestFor: string
  description: string
  badge?: string
  Body: ComponentType<TemplateBodyProps>
  sidebar?: {
    defaultSectionTypes: readonly SectionType[]
    defaultWidth: number
    position?: 'left' | 'right'
  }
  themeScope?: 'document' | 'template'
  defaultTheme?: Partial<ThemeConfig>
}
