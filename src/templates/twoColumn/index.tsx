// 两栏紧凑模板 —— 通栏身份区，教育与技能留在浅色侧栏。
import { defineTemplate } from '../defineTemplate'
import './twoColumn.css'

export const twoColumn = defineTemplate({
  id: 'twoColumn',
  label: '两栏紧凑',
  bestFor: '经历丰富 · 控制篇幅',
  description: '高信息密度，适合压缩到一页',
  sidebar: { defaultSectionTypes: ['skills', 'education'], defaultWidth: 32 },
  defaultTheme: { primaryColor: '#38bdf8' },
})
