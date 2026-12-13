// 重点色模板 —— 单栏 · 标题色块强调条
import { defineTemplate } from '../defineTemplate'
import './focus.css'

export const focus = defineTemplate({
  id: 'focus',
  label: '重点色',
  bestFor: '社招 · 突出关键业绩',
  description: '色块分节，浏览路径明确',
  defaultTheme: { primaryColor: '#2563eb' },
})
