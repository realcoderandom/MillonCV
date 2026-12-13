// 科技模板 —— 深色侧栏 + 强调色条（双栏，结构同 modern）
// 基本信息默认通栏，技能入侧栏，用户布局可覆盖分节位置。
import { defineTemplate } from '../defineTemplate'
import './tech.css'

export const tech = defineTemplate({
  id: 'tech',
  label: '科技',
  bestFor: '开发者 · 技术作品展示',
  description: '深色侧栏，强化技术标签',
  sidebar: { defaultSectionTypes: ['skills'], defaultWidth: 30 },
  defaultTheme: { primaryColor: '#38bdf8' },
})
