// 全局工具栏只承载文档、保存状态和文件操作，排版入口留在预览区。
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { ChevronDown, Download, Upload, FileDown, Sun, Moon, Plus, X } from 'lucide-react'
import type { Resume } from '@/resume/model'
import type { ResumeTarget } from '@/resume/focus'
import { useResumeStore } from '@/state/useResumeStore'
import { parseResumeMarkdown } from '@/resume/markdown/io'
import { ResumeSwitcher } from './ResumeSwitcher'
import { Button } from '@/shared/ui/Button'
import { Logo } from '@/shared/ui/Logo'
import { Popover } from '@/shared/ui/Popover'
import { SaveStatus } from './status/SaveStatus'
import type { PreviewLayoutStatus } from '@/preview/layout'
import { PrintExportDialog } from './PrintExportDialog'
import { exportCurrentMarkdown, flushActiveEditorDraft } from '@/state/editing/editorDraft'
import './document-toolbar.css'

export type EditMode = 'source' | 'rich' | 'modules'

interface Props {
  resume: Resume | null
  isNewSample: boolean
  onCreateBlank: (name?: string) => void
  onLocateEditor: (target: ResumeTarget) => void
  onReviewPages: () => void
  layoutStatus: PreviewLayoutStatus | null
  onExportPdf: (filename: string) => Promise<void> | void
}

export function Toolbar({ resume, isNewSample, onCreateBlank, onLocateEditor, onReviewPages, layoutStatus, onExportPdf }: Props) {
  const importResume = useResumeStore((s) => s.importResume)
  const uiTheme = useResumeStore((s) => s.uiTheme)
  const setUiTheme = useResumeStore((s) => s.setUiTheme)
  const fileRef = useRef<HTMLInputElement>(null)
  const printTriggerRef = useRef<HTMLButtonElement>(null)
  const [printDialogOpen, setPrintDialogOpen] = useState(false)
  const [importError, setImportError] = useState('')
  const [sampleDismissed, setSampleDismissed] = useState(false)
  const openImport = () => fileRef.current?.click()

  const handleImportFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setImportError('')
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const imported = parseResumeMarkdown(String(reader.result))
        flushSync(flushActiveEditorDraft)
        importResume(imported)
      } catch (error) {
        setImportError(`导入失败：${(error as Error).message}`)
      }
    }
    reader.onerror = () => setImportError('文件读取失败，请重新选择 Markdown 文件。')
    reader.readAsText(file)
    event.target.value = ''
  }

  return (
    <>
      <header className="toolbar precision-toolbar" data-no-print>
        <div className="precision-brand" aria-label="MillonCV"><Logo size={23} /><span>MillonCV</span></div>
        <span className="toolbar-divider" />
        <ResumeSwitcher onCreateBlank={onCreateBlank} />
        {resume && <SaveStatus resume={resume} compact />}
        <span className="toolbar-spacer" />
        <div className="toolbar-file-actions">
          <Popover align="right" contentRole="menu" ariaLabel="文件操作" trigger={
            <button type="button" className="precision-quiet-button file-trigger" aria-label="更多文件操作" title="导入或导出 Markdown">
              文件<ChevronDown size={13} />
            </button>
          }>
            <div className="file-menu">
              <button type="button" role="menuitem" aria-label="导入 Markdown" aria-describedby="import-description" onClick={openImport}>
                <Upload size={16} />
                <span>导入 Markdown<small id="import-description">另存为新简历，使用经典模板</small></span>
              </button>
              <button type="button" role="menuitem" aria-label="导出 Markdown" aria-describedby="export-description" disabled={!resume} onClick={exportCurrentMarkdown}>
                <FileDown size={16} />
                <span>导出 Markdown<small id="export-description">含正文与照片，不含排版与历史</small></span>
              </button>
            </div>
          </Popover>
          <button type="button" className="precision-icon-button" onClick={() => setUiTheme(uiTheme === 'dark' ? 'light' : 'dark')} title={uiTheme === 'dark' ? '切换浅色主题' : '切换深色主题'} aria-label={uiTheme === 'dark' ? '切换浅色主题' : '切换深色主题'}>{uiTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}</button>
          <Button ref={printTriggerRef} variant="primary" className="export-pdf-button" disabled={!resume} onClick={() => { flushSync(flushActiveEditorDraft); setPrintDialogOpen(true) }} title="检查后打开浏览器打印窗口" aria-label="导出 PDF"><Download size={16} /><span>导出 PDF</span></Button>
        </div>
        <input ref={fileRef} id="resume-markdown-import" name="resume-markdown-import" type="file" accept=".md,.markdown,text/markdown" hidden onChange={handleImportFile} />
      </header>
      {isNewSample && !sampleDismissed && (
        <div className="sample-actions" role="group" aria-label="示例简历操作" data-no-print>
          <span>示例简历<span>，可直接编辑</span></span>
          <button type="button" onClick={() => onCreateBlank()}><Plus size={14} />新建空白简历</button>
          <button type="button" onClick={openImport}><Upload size={14} />导入 Markdown</button>
          <button type="button" className="ui-icon-button" aria-label="关闭示例提示" title="关闭" onClick={() => setSampleDismissed(true)}><X size={14} /></button>
        </div>
      )}
      {importError && <div className="app-notice" role="alert" data-no-print><span>{importError}</span><button type="button" onClick={() => setImportError('')}>关闭</button></div>}
      {printDialogOpen && resume && <PrintExportDialog resume={resume} layoutStatus={layoutStatus} onClose={() => setPrintDialogOpen(false)} onPrint={onExportPdf} onLocateEditor={onLocateEditor} onReviewPages={onReviewPages} restoreFocusRef={printTriggerRef} />}
    </>
  )
}
