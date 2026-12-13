// 应用根：顶部工具栏 + 双栏工作区（编辑器 | 拖拽条 | 预览）
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { FilePlus, HardDrive, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useResumeStore, useCurrentResume } from '@/state/useResumeStore'
import type { Resume } from '@/resume/model'
import { hasSectionContent } from '@/preview/printableSections'
import { createSampleResume } from '@/resume/sample'
import { exportResumeToPdf } from '@/preview/pdf'
import { Toolbar, type EditMode } from '@/workspace/Toolbar'
import { EditorToolbar } from '@/workspace/EditorToolbar'
import { ResizeHandle } from '@/workspace/ResizeHandle'
import { SourceEditor } from '@/editor/source/SourceEditor'
import { ResumePhotoProvider } from '@/editor/photo/ResumePhotoProvider'
import { PreviewZoom } from '@/workspace/PreviewZoom'
import type { PreviewNavigation, PreviewView } from '@/preview/usePreviewViewport'
import { ResumePreview } from '@/preview/ResumePreview'
import { ErrorBoundary } from '@/preview/ErrorBoundary'
import { PreviewStatusBar, PreviewToolbar } from '@/workspace/PreviewToolbar'
import { Button } from '@/shared/ui/Button'
import { loadDocumentFont } from '@/preview/fonts'
import { PersistenceErrorBanner } from '@/workspace/status/PersistenceErrorBanner'
import { UndoDeleteToast } from '@/workspace/status/UndoDeleteToast'
import { ParseNoticeBanner } from '@/workspace/status/ParseNoticeBanner'
import type { PreviewLayoutStatus } from '@/preview/layout'
import { getSuggestedPdfFilename } from '@/preview/printReadiness'
import { resolveResumeTheme } from '@/templates/theme'
import { flushActiveEditorDraft } from '@/state/editing/editorDraft'
import { ContentDeleteToast } from '@/workspace/status/ContentDeleteToast'
import { StorageRecovery } from '@/workspace/status/StorageRecovery'
import { useResumeHydrationState } from '@/state/storage/resumeHydration'
import type { ContentUndo } from '@/resume/commands'
import { resolveResumeTarget, type ResumeFocusRequest, type ResumeTarget } from '@/resume/focus'

const RichEditor = lazy(() =>
  import('@/editor/rich/RichEditor').then((module) => ({ default: module.RichEditor })),
)
const ModularEditor = lazy(() =>
  import('@/editor/modules/ModularEditor').then((module) => ({ default: module.ModularEditor })),
)

const compactQuery = '(max-width: 860px)'

export default function App() {
  const hydration = useResumeHydrationState()
  const importResume = useResumeStore((s) => s.importResume)
  const createResume = useResumeStore((s) => s.createResume)
  const editorRatio = useResumeStore((s) => s.editorRatio)
  const setEditorRatio = useResumeStore((s) => s.setEditorRatio)
  const uiTheme = useResumeStore((s) => s.uiTheme)
  const current = useCurrentResume()
  const [initialSample, setInitialSample] = useState<Resume>()
  const [mode, setMode] = useState<EditMode>('modules')
  const [contentUndoStack, setContentUndoStack] = useState<ContentUndo[]>([])
  const pushContentUndo = useCallback((undo: ContentUndo) => {
    setContentUndoStack((previous) => [...previous.slice(-4), undo])
  }, [])
  const popContentUndo = useCallback(() => {
    setContentUndoStack((previous) => previous.slice(0, -1))
  }, [])
  const clearContentUndo = useCallback(() => setContentUndoStack([]), [])
  useEffect(() => {
    setContentUndoStack([])
  }, [current?.id])
  const changeMode = (next: EditMode) => {
    // 在下一编辑器读取 sections 前完成提交，避免靠卸载 cleanup 与挂载顺序碰运气。
    flushSync(flushActiveEditorDraft)
    if (mode === next) return
    const target = activeTarget.current
    setEditorFocusRequest(target ? { target, sequence: ++focusSequence.current } : null)
    setPreviewFocusRequest(null)
    setMode(next)
  }
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit')
  const activeTarget = useRef<ResumeTarget | null>(null)
  const [previewHighlight, setPreviewHighlight] = useState<ResumeTarget | null>(null)
  // 编辑位置与短暂的定位提示分开保存，取消提示后仍可定位回原字段。
  const highlightTarget = useCallback((target: ResumeTarget) => {
    activeTarget.current = target
    setPreviewHighlight(target)
  }, [])
  const [editorFocusRequest, setEditorFocusRequest] = useState<ResumeFocusRequest | null>(null)
  const [previewFocusRequest, setPreviewFocusRequest] = useState<ResumeFocusRequest | null>(null)
  const focusSequence = useRef(0)
  const lastEditorControl = useRef<HTMLElement | null>(null)
  const [isCompact, setIsCompact] = useState(() => window.matchMedia(compactQuery).matches)
  const [expanded, setExpanded] = useState<'edit' | 'preview' | null>(null)
  const [zoom, setZoom] = useState<number>()
  const [view, setView] = useState<PreviewView>({ page: 1, scale: 1, hasBreak: false })
  const navigationRef = useRef<PreviewNavigation>(null)
  const singlePane = expanded ?? (isCompact ? mobileView : null)
  const [previewLayout, setPreviewLayout] = useState<PreviewLayoutStatus | null>(null)
  const resumeRef = useRef<HTMLDivElement>(null)
  const handleLayoutStatus = useCallback((status: PreviewLayoutStatus) => {
    setPreviewLayout((previous) => {
      if (previous && JSON.stringify(previous) === JSON.stringify(status)) return previous
      return status
    })
  }, [])

  // 同步 UI 主题到根元素 data-ui-theme，驱动深/浅 CSS 变量切换
  useEffect(() => {
    document.documentElement.dataset.uiTheme = uiTheme
  }, [uiTheme])

  useEffect(() => {
    const query = window.matchMedia(compactQuery)
    const update = () => {
      setIsCompact(query.matches)
      setExpanded(null)
    }
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!previewHighlight) return
    if (previewHighlight.resumeId !== current?.id) {
      setPreviewHighlight(null)
      return
    }
    const timeout = window.setTimeout(() => setPreviewHighlight(null), 3000)
    return () => window.clearTimeout(timeout)
  }, [previewHighlight, current?.id])

  useEffect(() => {
    activeTarget.current = null
    setEditorFocusRequest((request) => request?.target.resumeId === current?.id ? request : null)
    setPreviewFocusRequest(null)
    setMobileView('edit')
    setExpanded(null)
  }, [current?.id])

  useEffect(() => {
    if (!expanded) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('.precision-popover, [aria-modal="true"]')) {
        setExpanded(null)
      }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [expanded])

  const currentFont = current ? resolveResumeTheme(current).fontFamily : undefined
  useEffect(() => {
    if (!currentFont) return
    void loadDocumentFont(currentFont)
  }, [currentFont])

  // 首次使用（无数据）注入示例简历；ref 防 StrictMode 双调用
  const initedRef = useRef(false)
  useEffect(() => {
    if (hydration.status !== 'ready') return
    if (initedRef.current) return
    initedRef.current = true
    if (useResumeStore.getState().resumes.length === 0) {
      const id = importResume(createSampleResume())
      setInitialSample(useResumeStore.getState().exportResume(id))
    }
  }, [hydration.status, importResume])

  const createBlank = (name?: string) => {
    flushSync(flushActiveEditorDraft)
    const names = new Set(useResumeStore.getState().resumes.map((item) => item.name))
    let suggested = '未命名简历'
    for (let number = 2; names.has(suggested); number++) suggested = `未命名简历 ${number}`
    const id = createResume(name?.trim() || suggested)
    const basics = useResumeStore.getState().exportResume(id)?.sections.find((section) => section.type === 'basics')
    setMode('modules')
    if (basics) {
      const target: ResumeTarget = { resumeId: id, sectionId: basics.id, field: 'name' }
      setEditorFocusRequest({ target, sequence: ++focusSequence.current })
    }
  }

  const handleExportPdf = async (filename?: string) => {
    flushSync(flushActiveEditorDraft)
    if (!resumeRef.current || !current) return
    try {
      await exportResumeToPdf(
        resumeRef.current,
        filename || `${getSuggestedPdfFilename(current)}.pdf`,
      )
    } catch (e) {
      alert(`PDF 导出失败：${(e as Error).message}`)
    }
  }

  const locatePreview = () => {
    flushSync(flushActiveEditorDraft)
    const latest = useResumeStore.getState().resumes.find((resume) => resume.id === current?.id)
    if (!latest) return
    const target = resolveResumeTarget(latest, activeTarget.current)
    if (target) {
      highlightTarget(target)
      setPreviewFocusRequest({ target, sequence: ++focusSequence.current })
    }
    if (expanded === 'edit') setExpanded(null)
    setMobileView('preview')
    if (isCompact) requestAnimationFrame(() => document.querySelector<HTMLElement>('.preview-back-button')?.focus({ preventScroll: true }))
  }

  const locateEditor = (requested: ResumeTarget) => {
    // 点击预览保留当前编辑模式，先提交尚未完成防抖的输入。
    flushSync(flushActiveEditorDraft)
    const latest = useResumeStore.getState().resumes.find((resume) => resume.id === current?.id)
    const target = latest && resolveResumeTarget(latest, requested)
    if (!target) return
    setExpanded(null)
    setMobileView('edit')
    highlightTarget(target)
    setEditorFocusRequest({ target, sequence: ++focusSequence.current })
  }

  const reviewPages = () => {
    setExpanded(null)
    setMobileView('preview')
    requestAnimationFrame(() => {
      if (view.hasBreak) navigationRef.current?.showBreak()
      else navigationRef.current?.goToPage(previewLayout?.pageCount ?? 1)
      document.querySelector<HTMLButtonElement>('.page-count-button')?.focus({ preventScroll: true })
    })
  }

  const editorToolbar = (controls?: ReactNode) => <EditorToolbar mode={mode} onModeChange={changeMode} onPreview={locatePreview} extra={!isCompact && (
    <button className="ui-icon-button focus-editor-button" type="button" aria-label={expanded === 'edit' ? '退出专注编辑' : '专注编辑'} title={expanded === 'edit' ? '退出专注编辑' : '专注编辑'} onClick={() => setExpanded(expanded === 'edit' ? null : 'edit')}>
      {expanded === 'edit' ? <PanelRightOpen size={15} /> : <PanelRightClose size={15} />}
    </button>
  )}>{controls}</EditorToolbar>
  const returnToEditor = () => {
    setExpanded(null)
    setMobileView('edit')
    requestAnimationFrame(() => {
      const control = lastEditorControl.current
      if (control?.isConnected && !control.closest('[hidden]')) control.focus({ preventScroll: true })
    })
  }

  if (hydration.status !== 'ready') return <StorageRecovery state={hydration} />

  return (
    <div className="app precision-app" data-mobile-view={mobileView} data-single-pane={singlePane ?? undefined} data-expanded={expanded ?? undefined} data-editor-mode={mode}>
      <a className="skip-to-editor" href="#workspace">跳到简历编辑区</a>
      <Toolbar
        resume={current}
        layoutStatus={previewLayout}
        isNewSample={current === initialSample}
        onCreateBlank={createBlank}
        onLocateEditor={locateEditor}
        onReviewPages={reviewPages}
        onExportPdf={handleExportPdf}
      />
      <PersistenceErrorBanner resume={current} />
      <main id="workspace" className="workspace" tabIndex={-1}>
        {current ? (
          <ResumePhotoProvider resume={current}>
            <section
              className="editor-pane"
              aria-label="内容编辑"
              style={{ flex: `0 0 ${editorRatio * 100}%` }}
              onFocusCapture={(event) => {
                if (event.target.matches('input, textarea, [contenteditable="true"]')) lastEditorControl.current = event.target
              }}
              {...(singlePane === 'preview' ? { inert: '' } : {})}
              aria-hidden={singlePane === 'preview' ? true : undefined}
            >
              {mode !== 'modules' && editorToolbar()}
              <ParseNoticeBanner resumeId={current.id} />
              {mode === 'source' ? (
                <SourceEditor key={current.id} resume={current} onTargetChange={highlightTarget} focusRequest={editorFocusRequest} />
              ) : (
                <Suspense fallback={<div className="editor-loading">正在加载编辑器…</div>}>
                  {mode === 'modules'
                    ? <ModularEditor key={current.id} resume={current} isMobile={isCompact} onRemove={pushContentUndo} renderToolbar={editorToolbar} onTargetChange={highlightTarget} focusRequest={editorFocusRequest} />
                    : <RichEditor key={current.id} resume={current} onTargetChange={highlightTarget} focusRequest={editorFocusRequest} />}
                </Suspense>
              )}
              <footer className="editor-status-bar">
                <span><HardDrive size={12} />仅保存在当前浏览器</span>
                <span className="editor-status-meta">
                  {previewLayout && previewLayout.resumeId === current.id ? (
                    <span className={`editor-page-indicator${previewLayout.result === 'overflow' ? ' is-overflow' : ''}`}>
                      {previewLayout.pending
                        ? '测量页数中…'
                        : previewLayout.error
                          ? '分页失败'
                          : previewLayout.result === 'compressed'
                            ? `共 ${previewLayout.pageCount} 页 · 已压缩`
                            : previewLayout.result === 'overflow'
                              ? `共 ${previewLayout.pageCount} 页 · 已保留原字号`
                              : `共 ${previewLayout.pageCount} 页`}
                    </span>
                  ) : null}
                  <span>{current.sections.filter((section) => section.type !== 'basics' && hasSectionContent(section)).length} 个内容章节</span>
                </span>
              </footer>
            </section>
            <ResizeHandle ratio={editorRatio} onRatioChange={setEditorRatio} disabled={Boolean(singlePane)} />
            <section
              className="preview-pane"
              aria-label="简历实时预览"
              {...(singlePane === 'edit' ? { inert: '' } : {})}
              aria-hidden={singlePane === 'edit' ? true : undefined}
            >
              <PreviewToolbar resume={current} layoutStatus={previewLayout} onEdit={returnToEditor}
                page={view.page} hasBreak={view.hasBreak}
                onPageChange={(page) => navigationRef.current?.goToPage(page)}
                onShowBreak={() => navigationRef.current?.showBreak()}
                viewControls={<PreviewZoom zoom={zoom} scale={view.scale} onZoom={setZoom} fullscreen={expanded === 'preview'}
                  onToggleFullscreen={() => setExpanded(expanded === 'preview' ? null : 'preview')} />}
              />
              <div className="preview-scroll" onClick={(event) => {
                if (!(event.target as Element).closest('[data-resume-field]')) setPreviewHighlight(null)
              }}>
                <ErrorBoundary sections={current.sections}>
                  <ResumePreview resume={current} rootRef={resumeRef}
                    navigationRef={navigationRef} zoom={zoom} onViewChange={setView}
                    onExitFullScreen={() => setExpanded(null)} onLayoutStatus={handleLayoutStatus} activeTarget={previewHighlight} focusRequest={previewFocusRequest} onEditTarget={locateEditor} onClearHighlight={() => setPreviewHighlight(null)} />
                </ErrorBoundary>
              </div>
              <PreviewStatusBar resume={current} layoutStatus={previewLayout} />
            </section>
          </ResumePhotoProvider>
        ) : (
          <div className="empty-workspace">
            <FilePlus size={32} strokeWidth={1.3} />
            <h1>开始一份新的简历</h1>
            <p>新建简历，或从顶部文件菜单导入 Markdown。</p>
            <Button variant="primary" onClick={() => createBlank()}>新建简历</Button>
          </div>
        )}
      </main>
      <UndoDeleteToast />
      <ContentDeleteToast stack={contentUndoStack} onPop={popContentUndo} onClear={clearContentUndo} />
    </div>
  )
}
