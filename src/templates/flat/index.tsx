// 平面大气模板 —— 单栏 · 扁平满宽色块标题
import { defineTemplate } from '../defineTemplate'
import './flat.css'

export const flat = defineTemplate({
  id: 'flat',
  label: '平面大气',
  bestFor: '市场 · 运营与销售',
  description: '满宽标题，层级醒目直接',
  defaultTheme: { primaryColor: '#2b6cb0' },
})
