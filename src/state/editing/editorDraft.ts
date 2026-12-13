import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { downloadResumeMd } from '@/resume/markdown/io'
import { flushResumeStorage, useResumeStore } from '../useResumeStore'
import { flushDraftAndStorage } from './draftFlushProtocol'

const FLUSH_EDITOR_DRAFT = 'resume-maker:flush-editor-draft'

/** 写入失败时队列仍保留最近状态，没有挂载编辑器也能重试。 */
export function flushActiveEditorDraft() {
  flushDraftAndStorage(() => window.dispatchEvent(new Event(FLUSH_EDITOR_DRAFT)), flushResumeStorage)
}

/** 常规导出和存储失败时的抢救导出都以草稿提交后的内存数据为准。 */
export function exportCurrentMarkdown() {
  flushSync(flushActiveEditorDraft)
  const { currentId, exportResume } = useResumeStore.getState()
  const latest = currentId && exportResume(currentId)
  if (latest) downloadResumeMd(latest)
}

/** 在刷新、关闭标签页及页面进入后台时同步保存最后一次输入。 */
export function usePageExitDraftFlush(flushDraft: () => void) {
  const flushRef = useRef(flushDraft)
  flushRef.current = flushDraft

  useEffect(() => {
    const commit = () => flushRef.current()
    const flush = () => flushDraftAndStorage(commit, flushResumeStorage)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flush()
    }

    window.addEventListener('pagehide', flush)
    window.addEventListener(FLUSH_EDITOR_DRAFT, commit)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', flush)
      window.removeEventListener(FLUSH_EDITOR_DRAFT, commit)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])
}
