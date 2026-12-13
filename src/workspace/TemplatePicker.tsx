// 列表只渲染小样。仅选中的模板用当前简历独立分页，确认后才更新文档。
import { memo, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Check, LayoutTemplate, X } from 'lucide-react'
import { ErrorBoundary } from '@/preview/ErrorBoundary'
import type { PreviewLayoutStatus } from '@/preview/layout'
import { ResumePreview } from '@/preview/ResumePreview'
import type { Resume, Section } from '@/resume/model'
import { useModalFocus } from '@/shared/hooks/useModalFocus'
import { Button } from '@/shared/ui/Button'
import { selectWrapCls } from '@/shared/ui/classes'
import { flushActiveEditorDraft } from '@/state/editing/editorDraft'
import { useResumeStore } from '@/state/useResumeStore'
import { TEMPLATES, getTemplate, type TemplateId, type TemplatePlugin } from '@/templates/registry'
import { TemplatePaper } from '@/templates/TemplatePaper'
import { resolveResumeTheme, selectResumeTemplate } from '@/templates/theme'
import './template-picker.css'

// 有意只展示页首、经历和技能，避免把 A4 纸张底部的留白缩进小样。
const THUMBNAIL_SECTIONS: Section[] = [
  {
    id: 'thumb-basics', type: 'basics', title: '基本信息',
    data: {
      name: '张三', title: '前端工程师', summary: '',
      contact: { phone: '138-0000-0000', email: 'zhangsan@example.com', location: '上海', website: '', github: '' },
    },
  },
  {
    id: 'thumb-exp', type: 'experience', title: '工作经历',
    data: { items: [{
      id: 'thumb-item', title: '产品研发中心', subtitle: '高级前端工程师', rightText: '2021 — 至今',
      description: '- 主导直播中台架构升级，首屏加载时间降至 1.1 秒。\n- 负责前端组件库的设计与维护。',
    }] },
  },
  { id: 'thumb-skills', type: 'skills', title: '专业技能', data: { content: 'React · TypeScript · Vite · Node.js' } },
]

const TemplateThumb = memo(function TemplateThumb({ template, resume }: { template: TemplatePlugin<TemplateId>; resume: Resume }) {
  const theme = resolveResumeTheme(selectResumeTemplate(resume, template.id), template)
  return (
    <div aria-hidden="true" {...{ inert: '' }} className="template-sample">
      <TemplatePaper template={template} theme={theme} sections={THUMBNAIL_SECTIONS} />
    </div>
  )
})

interface DialogProps {
  resume: Resume
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement>
}

function navigateTemplates(event: KeyboardEvent<HTMLDivElement>) {
  const choices = Array.from(event.currentTarget.querySelectorAll('button'))
  const index = choices.indexOf(event.target as HTMLButtonElement)
  if (index < 0) return
  let next: number
  switch (event.key) {
    case 'ArrowRight': case 'ArrowDown': next = (index + 1) % choices.length; break
    case 'ArrowLeft': case 'ArrowUp': next = (index + choices.length - 1) % choices.length; break
    case 'Home': next = 0; break
    case 'End': next = choices.length - 1; break
    default: return
  }
  event.preventDefault()
  choices[next].focus()
  choices[next].click()
}

function TemplateDialog({ resume, onClose, triggerRef }: DialogProps) {
  const setTemplate = useResumeStore(s => s.setTemplate)
  const [selection, setSelection] = useState(resume.template)
  const [layout, setLayout] = useState<PreviewLayoutStatus | null>(null)
  const [actualSize, setActualSize] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const selectedRef = useRef<HTMLButtonElement>(null)
  const currentLabel = getTemplate(resume.template).label
  const legacy = !TEMPLATES.some(t => t.id === resume.template)
  const selected = getTemplate(selection)
  const trial = useMemo(() => selection === resume.template ? resume : selectResumeTemplate(resume, selection), [resume, selection])
  const ready = layout && !layout.pending && !layout.error
  const canApply = ready && selection !== resume.template

  useModalFocus({ containerRef: dialogRef, initialFocusRef: selectedRef, restoreFocusRef: triggerRef, onClose })

  const apply = () => {
    if (!canApply) return
    flushSync(flushActiveEditorDraft)
    setTemplate(resume.id, selection)
    onClose()
  }

  return (
    <div data-no-print className="template-backdrop ui-dialog-backdrop" role="dialog" aria-modal="true" aria-labelledby="template-dialog-title"
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="template-dialog ui-dialog-panel" ref={dialogRef} tabIndex={-1}>
        <header className="template-dialog-heading">
          <h2 id="template-dialog-title">选择模板</h2>
          <span className="template-current">当前使用「{currentLabel}」</span>
          <div className="template-zoom" role="group" aria-label="试用预览缩放">
            <button type="button" aria-pressed={!actualSize} onClick={() => setActualSize(false)}>适宽</button>
            <button type="button" aria-pressed={actualSize} onClick={() => setActualSize(true)}>100%</button>
          </div>
          <button type="button" className="ui-icon-button" aria-label="关闭模板选择" onClick={onClose}><X size={17} /></button>
        </header>
        {legacy && <p className="template-legacy" role="status">「{currentLabel}」仍可编辑和导出。更换后将无法从列表重新选择。</p>}
        <div className="template-browser">
          <div className="template-options" role="group" aria-label="可用模板" onKeyDown={navigateTemplates}>
            {TEMPLATES.map((t: TemplatePlugin<TemplateId>) => {
              const active = selection === t.id
              const kind = t.badge ?? (t.sidebar ? '侧栏' : '单栏')
              return (
                <button key={t.id} type="button" className="template-card"
                  ref={active ? selectedRef : null}
                  title={`${t.label}：${t.bestFor}`}
                  aria-label={`${t.label}，适合${t.bestFor}，${t.description}`}
                  aria-current={t.id === resume.template || undefined}
                  aria-pressed={active}
                  onClick={event => {
                    if (active) return
                    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                    setLayout(null)
                    setSelection(t.id)
                  }}>
                  <TemplateThumb template={t} resume={resume} />
                  <span className="template-card-info">
                    <span className="template-card-label">{t.label}<small>{kind}</small></span>
                    <span className="template-card-scene">{t.bestFor}</span>
                  </span>
                  {active && <Check className="template-picked" size={15} strokeWidth={2.5} aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          <div className="template-trial" role="region" tabIndex={0} aria-label={`${selected.label}模板试用`}>
            <ErrorBoundary sections={trial.sections}>
              <ResumePreview resume={trial} previewOnly zoom={actualSize ? 1 : undefined} onLayoutStatus={setLayout} />
            </ErrorBoundary>
          </div>
        </div>
        <footer className="template-dialog-footer">
          <div className="template-summary">
            <div role="status">
              <strong>{selected.label}</strong>
              <span>{layout?.error ? '分页失败' : ready ? `A4 · ${layout.pageCount} 页` : '分页中…'}</span>
              {ready && layout.result === 'compressed' && <span>已压缩 {layout.compressionPercent}%</span>}
            </div>
            <p>{selected.description}</p>
          </div>
          <Button type="button" onClick={onClose}>取消</Button>
          <Button type="button" variant="primary" disabled={!canApply} onClick={apply}>应用模板</Button>
        </footer>
      </div>
    </div>
  )
}

export function TemplatePicker({ resume }: { resume: Resume }) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const currentLabel = getTemplate(resume.template).label
  return <>
    <button ref={triggerRef} type="button" className={`${selectWrapCls} template-trigger`}
      onClick={() => { flushSync(flushActiveEditorDraft); setOpen(true) }}
      title="切换布局模板" aria-label={`模板：${currentLabel}，切换布局模板`} aria-haspopup="dialog" aria-expanded={open}>
      <LayoutTemplate size={14} className="text-[var(--muted)] flex-shrink-0" />
      <span className="text-[13px] text-[var(--fg-dim)]">模板</span>
      <span className="text-[13px] text-[var(--fg)] font-medium">{currentLabel}</span>
    </button>
    {open && createPortal(<TemplateDialog key={resume.id} resume={resume} onClose={() => setOpen(false)} triggerRef={triggerRef} />, document.body)}
  </>
}
