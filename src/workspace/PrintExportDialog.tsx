import { useEffect, useRef, useState, type RefObject } from 'react'
import { AlertTriangle, Printer, X } from 'lucide-react'
import type { Resume } from '@/resume/model'
import type { ResumeTarget } from '@/resume/focus'
import type { PreviewLayoutStatus } from '@/preview/layout'
import { getPrintReadiness } from '@/preview/printReadiness'
import { hasSectionContent } from '@/preview/printableSections'
import { loadDocumentFont } from '@/preview/fonts'
import { flushResumePagination } from '@/preview/pagination/paginationReady'
import { resolveResumeTheme } from '@/templates/theme'
import { Button } from '@/shared/ui/Button'
import { useModalFocus } from '@/shared/hooks/useModalFocus'

interface Props {
  resume: Resume
  layoutStatus: PreviewLayoutStatus | null
  onClose: () => void
  onLocateEditor: (target: ResumeTarget) => void
  onReviewPages: () => void
  onPrint: (filename: string) => Promise<void> | void
  restoreFocusRef: RefObject<HTMLButtonElement | null>
}

export function PrintExportDialog({ resume, layoutStatus, onClose, onLocateEditor, onReviewPages, onPrint, restoreFocusRef }: Props) {
  const readiness = getPrintReadiness(resume, layoutStatus)
  const [fontState, setFontState] = useState<'checking' | 'ready' | 'failed'>('checking')
  const [printing, setPrinting] = useState(false)
  const [filename, setFilename] = useState(readiness.suggestedFilename)
  const dialogRef = useRef<HTMLDivElement>(null)
  const missingName = readiness.issues.includes('missing-name')
  const layoutPending = readiness.issues.includes('layout-pending')
  const layoutFailed = readiness.issues.includes('layout-failed')
  const unsafeOverflow = readiness.issues.includes('unsafe-overflow')
  const empty = readiness.issues.includes('empty-document')
  const basics = resume.sections.find((section) => section.type === 'basics')
  const hidden = resume.sections.filter((section) => section.type !== 'basics' && !hasSectionContent(section))
  const fontFamily = resolveResumeTheme(resume).fontFamily

  useEffect(() => {
    flushResumePagination(document.getElementById('resume-print-root'))
  }, [])

  useEffect(() => {
    let active = true
    void loadDocumentFont(fontFamily)
      .then(({ ready }) => {
        if (active) setFontState(ready ? 'ready' : 'failed')
      })
      .catch(() => {
        if (active) setFontState('failed')
      })
    return () => { active = false }
  }, [fontFamily])

  useModalFocus({ containerRef: dialogRef, restoreFocusRef, onClose })

  const jump = (target?: ResumeTarget) => {
    onClose()
    requestAnimationFrame(() => target ? onLocateEditor(target) : onReviewPages())
  }

  const handlePrint = async () => {
    setPrinting(true)
    try {
      await onPrint(`${filename.trim() || readiness.suggestedFilename}.pdf`)
      onClose()
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div
      data-no-print
      className="ui-dialog-backdrop fixed inset-0 z-[70] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-dialog-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div ref={dialogRef} tabIndex={-1} className="print-dialog-panel ui-dialog-panel w-full max-w-[460px] border border-[var(--border)] bg-[var(--panel-raised)] shadow-[var(--shadow-soft)]">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
          <h2 id="print-dialog-title" className="flex items-center gap-2 text-[17px] font-medium text-[var(--fg)]">
            <Printer size={16} /> 打印 / 导出 PDF
          </h2>
          <button type="button" aria-label="关闭打印检查" onClick={onClose} className="ui-icon-button h-8 w-8">
            <X size={15} />
          </button>
        </div>
        <div className="print-dialog-content min-h-0 overflow-y-auto px-4 py-4 text-[13px] text-[var(--fg)]">
          <div className="grid gap-3" aria-live="polite">
            {layoutFailed && <p role="alert" className="text-[var(--danger)]">分页失败，请刷新页面后重试。已暂停打印，避免导出旧内容。</p>}
            {(empty || missingName) && <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0 text-[var(--danger)]" />
              <span className="flex-1">{empty ? '简历为空，请先填写内容。' : '正文尚未填写姓名'}</span>
              {basics && <Button type="button" size="sm" onClick={() => jump({ resumeId: resume.id, sectionId: basics.id, field: 'name' })}>补充姓名</Button>}
            </div>}
            {hidden.length > 0 && <div className="text-[var(--fg-dim)]">
              <p>以下空模块已从预览和 PDF 中略过</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {hidden.map((section) => (
                  <Button type="button" size="sm" key={section.id} className="max-w-full" onClick={() => jump({ resumeId: resume.id, sectionId: section.id, field: 'heading' })}>
                    <span className="truncate">{section.title || '未命名模块'}</span>
                  </Button>
                ))}
              </div>
            </div>}
            {!layoutFailed && !empty && <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{layoutPending ? '正在计算页数' : `A4 · ${readiness.pageCount} 页`} · {fontState === 'checking' ? '检查字体中' : fontState === 'ready' ? '字体就绪' : '使用系统备用字体'}</span>
              {(readiness.pageCount ?? 0) > 1 && <Button type="button" size="sm" onClick={() => jump()}>查看分页</Button>}
            </div>}
            {unsafeOverflow && <p className="text-[var(--fg-dim)]">内容超出一页，已保留原字号，可直接导出多页。</p>}
          </div>
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <label htmlFor="pdf-filename" className="font-medium">PDF 文件名</label>
            <div className="print-filename-field mt-2 flex min-h-10 items-center rounded-[var(--ui-radius-md)] border border-[var(--border-strong)] bg-[var(--panel)] focus-within:border-[var(--ui-accent)]">
              <input id="pdf-filename" value={filename} onChange={(event) => setFilename(event.target.value)}
                className="min-w-0 flex-1 border-none bg-transparent px-2.5 text-[14px] text-[var(--fg)] outline-none" />
              <span className="border-l border-[var(--border)] px-2.5 font-mono text-[12px] text-[var(--muted)]">.pdf</span>
            </div>
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-[var(--fg-dim)]">在打印窗口选择「另存为 PDF」，确认文件名和 A4 纸张，缩放设为 100%，关闭页眉和页脚。</p>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border)] bg-[var(--panel-2)] px-4 py-3">
          <Button type="button" onClick={onClose}>取消</Button>
          <button type="button" onClick={() => void handlePrint()} disabled={empty || printing || fontState === 'checking' || layoutPending || layoutFailed} className="ui-button ui-button-primary">
            <Printer size={14} /> {printing ? '正在打开…' : '打开打印窗口'}
          </button>
        </div>
      </div>
    </div>
  )
}
