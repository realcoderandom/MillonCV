// 现代模板 —— 通栏身份区 + 浅色技能侧栏，保留用户跨栏与排序配置。
import { defineTemplate } from '../defineTemplate'
import './modern.css'

export const modern = defineTemplate({
  id: 'modern',
  label: '现代',
  bestFor: '互联网 · 产品与技术',
  description: '通栏页首与浅色侧栏，快速定位经历与技能',
  sidebar: { defaultSectionTypes: ['skills'], defaultWidth: 30 },
  defaultTheme: { primaryColor: '#1abc9c' },
})
