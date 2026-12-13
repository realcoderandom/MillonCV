import { useCallback, useImperativeHandle, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { findResumeTarget, readResumeTarget, type ResumeTarget } from '@/resume/focus'
import { PAGE_WIDTH } from './pagination/resumePagination'

export interface PreviewNavigation {
  goToPage: (page: number) => void
  showBreak: () => void
}

export interface PreviewView {
  page: number
  scale: number
  hasBreak: boolean
}

interface Props {
  resumeId: string
  frameRef: RefObject<HTMLIFrameElement>
  navigationRef?: RefObject<PreviewNavigation>
  layoutVersion: number
  zoom?: number
  onViewChange?: (view: PreviewView) => void
}

interface ReadingPosition {
  target: ResumeTarget
  offset: number
  top: number
}

// 坐标以分页文档的 CSS 像素记录，缩放只影响外层窗口，绝不回写排版参数。
export function usePreviewViewport({ resumeId, frameRef, navigationRef, layoutVersion, zoom, onViewChange }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [fitScale, setFitScale] = useState(1)
  const scale = zoom ?? fitScale
  const previousScale = useRef(scale)
  const position = useRef<ReadingPosition | null>(null)
  const pageTops = useRef<number[]>([])
  const breaks = useRef<number[]>([])

  useLayoutEffect(() => {
    const container = wrapRef.current?.parentElement
    if (!container) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) setFitScale(Math.min(1, entry.contentRect.width / PAGE_WIDTH))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    position.current = null
    wrapRef.current?.parentElement?.scrollTo(0, 0)
  }, [resumeId])

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const container = wrap?.parentElement
    const frame = frameRef.current
    if (!wrap || !container || !frame) return
    // 缩小前先记住当前读到的位置，否则浏览器会先把 scrollTop 截到新的最大值。
    const oldScale = previousScale.current
    const { clientWidth, clientHeight, scrollTop } = container
    const viewport = container.getBoundingClientRect()
    const paper = frame.getBoundingClientRect()
    const x = (viewport.left + clientWidth / 2 - paper.left) / oldScale
    const y = (viewport.top + clientHeight / 2 - paper.top) / oldScale
    const marked = frame.contentDocument?.querySelector('[data-resume-highlight]')?.getBoundingClientRect()
    const visible = marked && Math.abs(marked.top - y) * oldScale < clientHeight / 2
    const focusX = visible ? marked.left + Math.min(marked.width / 2, clientWidth / (2 * scale) - 20) : x
    const focusY = visible ? marked.top + Math.min(marked.height / 2, clientHeight / (2 * scale) - 20) : y
    wrap.style.setProperty('--view-scale', String(scale))
    previousScale.current = scale
    if (oldScale === scale) return
    const style = getComputedStyle(container)
    container.scrollLeft = focusX * scale + parseFloat(style.paddingLeft) - clientWidth / 2
    if (scrollTop || visible) {
      container.scrollTop = focusY * scale + parseFloat(style.paddingTop) - clientHeight / 2
    }
  }, [scale, frameRef])

  // 只在真正开始重排时取一次锚点，连续输入和拖动滚动条不会遍历所有字段。
  const rememberPosition = useCallback(() => {
    const container = wrapRef.current?.parentElement
    const frame = frameRef.current
    const doc = frame?.contentDocument
    if (!container || !frame || !doc || container.scrollTop < 32 || position.current) return
    const top = (container.getBoundingClientRect().top - frame.getBoundingClientRect().top) / previousScale.current
    const fields = doc.querySelectorAll<HTMLElement>('[data-resume-field]')
    for (const field of fields) {
      const { top: y } = field.getBoundingClientRect()
      if (y < top || y > top + container.clientHeight / previousScale.current) continue
      const target = readResumeTarget(field, doc.body, resumeId)
      if (target && findResumeTarget(doc.body, target) === field) {
        position.current = { target, offset: y - top, top: container.scrollTop }
        break
      }
    }
  }, [frameRef, resumeId])

  useLayoutEffect(() => {
    const doc = frameRef.current?.contentDocument
    const container = wrapRef.current?.parentElement
    if (!doc || !container || !layoutVersion) return
    const pages = [...doc.querySelectorAll<HTMLElement>('.pagedjs_page')]
    pageTops.current = pages.map(page => page.getBoundingClientRect().top)
    breaks.current = pageTops.current.filter((_, i) => i > 0 && pages[i].querySelector(
      '[data-resume-item][data-split-from], [data-resume-project][data-split-from], [data-resume-field][data-split-from]',
    ))
    const saved = position.current
    position.current = null
    if (!saved || Math.abs(container.scrollTop - saved.top) > 2) return
    const field = findResumeTarget(doc.body, saved.target)
    if (field) {
      container.scrollTop = (field.getBoundingClientRect().top - saved.offset) * previousScale.current + parseFloat(getComputedStyle(container).paddingTop)
    }
  }, [frameRef, layoutVersion])

  useImperativeHandle(navigationRef, () => ({
    goToPage(page) {
      const top = pageTops.current[page - 1]
      if (top !== undefined) wrapRef.current?.parentElement?.scrollTo({ top: top * scale })
    },
    showBreak() {
      const container = wrapRef.current?.parentElement
      if (!container || !breaks.current.length) return
      const center = container.clientHeight / 2
      const next = breaks.current.find(y => y * scale > container.scrollTop + center + 40) ?? breaks.current[0]
      container.scrollTo({ top: next * scale - center + parseFloat(getComputedStyle(container).paddingTop) })
    },
  }), [scale])

  useLayoutEffect(() => {
    const container = wrapRef.current?.parentElement
    if (!container || !onViewChange) return
    let previous = 0
    const update = () => {
      const { scrollTop, scrollHeight, clientHeight } = container
      const end = scrollTop > 1 && scrollTop + clientHeight >= scrollHeight - 2
      const y = (scrollTop + clientHeight * .35) / scale
      const tops = pageTops.current
      const next = tops.findIndex(top => top > y)
      const page = Math.max(1, end || next < 0 ? tops.length : next)
      if (page !== previous) onViewChange({ page, scale, hasBreak: breaks.current.length > 0 })
      previous = page
    }
    update()
    container.addEventListener('scroll', update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => {
      container.removeEventListener('scroll', update)
      observer.disconnect()
    }
  }, [layoutVersion, onViewChange, scale])

  return { wrapRef, rememberPosition }
}
