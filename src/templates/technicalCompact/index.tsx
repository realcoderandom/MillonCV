// 技术精简：高密度技术简历，复用结构化照片、子项目与 Markdown 正文。
import { defineTemplate } from '../defineTemplate'
import { ItemHeader } from '../rendering'
import './technicalCompact.css'

export const technicalCompact = defineTemplate({
  id: 'technicalCompact',
  label: '技术精简',
  bestFor: '技术求职 · 实习与项目经验',
  description: '蓝色分节线、灰色公司条与高密度单栏',
  badge: '紧凑',
  components: {
    ItemHeader: ({ item }) => <ItemHeader item={item} separator=" · " />,
  },
  themeScope: 'template',
  // 保留紧凑正文与 10mm 横向边距，收敛章节字号并增加行间留白，拉开层级。
  defaultTheme: {
    primaryColor: '#2458b8',
    fontSize: 14,
    margin: 37.8,
    lineHeight: 1.52,
    fontFamily: 'sans',
    h1Size: 32,
    h2Size: 17,
    h3Size: 15.33,
    sectionGap: 10,
  },
})
