import type { DatedItem, Section } from '@/resume/model'

function hasText(value?: string) {
  return Boolean(value?.trim())
}

function hasItemContent(item: DatedItem): boolean {
  return [item.title, item.subtitle, item.rightText, item.description].some(hasText)
    || Boolean(item.projects?.some(hasItemContent))
}

// 只在渲染边界忽略空模块，完整结构仍用于编辑、快照和 Markdown 往返。
export function hasSectionContent(section: Section): boolean {
  switch (section.type) {
    case 'basics': {
      const { name, title, workExperience, contact, summary, photo } = section.data
      return [name, title, workExperience, ...Object.values(contact), summary, photo].some(hasText)
    }
    case 'custom':
    case 'skills':
      return hasText(section.data.content)
    default:
      return section.data.items.some(hasItemContent)
  }
}
