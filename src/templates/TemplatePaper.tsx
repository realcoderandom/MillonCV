import { forwardRef, memo } from 'react'
import { clampSidebarWidth } from '@/resume/layout'
import type { ThemeConfig } from '@/resume/model'
import { themeStyle } from './rendering'
import type { TemplateBodyProps, TemplatePlugin } from './types'

interface PaperProps extends TemplateBodyProps {
  template: TemplatePlugin
  theme: ThemeConfig
}

// 小样不传文档布局，使用模板默认栏宽。试用、正式预览和打印共用同一份布局。
export const TemplatePaper = memo(forwardRef<HTMLDivElement, PaperProps>(function TemplatePaper(
  { template, theme, sections, layout }, ref,
) {
  const { id, sidebar, Body } = template
  const style = {
    ...themeStyle(theme),
    '--sidebar-width': sidebar ? `${clampSidebarWidth(layout?.sidebarWidth ?? sidebar.defaultWidth)}%` : undefined,
  }
  return (
    <div ref={ref} className={`resume ${id}`} style={style}
      data-layout={sidebar ? 'sidebar' : 'single'} data-sidebar-position={sidebar?.position}>
      <Body sections={sections} layout={layout} />
    </div>
  )
}))
