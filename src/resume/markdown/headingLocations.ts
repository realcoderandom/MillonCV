import type { ResumeTarget } from '../focus'
import type { ParsedHeading } from './parse'

export interface HeadingLocation {
  offset: number
  target: ResumeTarget
}

// Markdown 的字符偏移和文档编辑器的节点位置各自计量，只共享标题对应的结构标识。
export function headingLocations(resumeId: string, bindings: readonly ParsedHeading[]): HeadingLocation[] {
  const locations: HeadingLocation[] = []
  let sectionId: string | undefined
  let itemId: string | undefined
  for (const { offset, metadata } of bindings) {
    if (metadata.kind === 'section') {
      sectionId = metadata.id
      itemId = undefined
      locations.push({ offset, target: { resumeId, sectionId } })
    } else if (sectionId && metadata.kind === 'item') {
      itemId = metadata.id
      locations.push({ offset, target: { resumeId, sectionId, itemId } })
    } else if (sectionId && itemId && metadata.kind === 'subproject') {
      locations.push({ offset, target: { resumeId, sectionId, itemId, projectId: metadata.id } })
    }
  }
  return locations
}

export function targetAtPosition(locations: readonly HeadingLocation[], position: number): ResumeTarget | null {
  for (let i = locations.length - 1; i >= 0; i--) {
    if (locations[i].offset <= position) return locations[i].target
  }
  return null
}

/** 只在同一简历的同一章节内退回父条目或标题，避免同名章节之间跳错位置。 */
export function positionOfTarget(locations: readonly HeadingLocation[], target: ResumeTarget): number | null {
  let fallback: number | null = null
  for (const { offset, target: candidate } of locations) {
    if (candidate.resumeId !== target.resumeId || candidate.sectionId !== target.sectionId) continue
    if (candidate.itemId && candidate.itemId !== target.itemId) continue
    if (candidate.projectId && candidate.projectId !== target.projectId) continue
    if (candidate.itemId === target.itemId && candidate.projectId === target.projectId) return offset
    fallback = offset
  }
  return fallback
}
