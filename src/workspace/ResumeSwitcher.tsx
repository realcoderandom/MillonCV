// 当前文档作为简历管理入口，集中保留切换、新建、复制、重命名与删除操作。
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { flushActiveEditorDraft } from '@/state/editing/editorDraft'
import { Plus, Copy, Trash2, Pencil, Check, X, FileText, ChevronDown } from 'lucide-react'
import type { Resume } from '@/resume/model'
import { getSuggestedPdfFilename } from '@/preview/printReadiness'
import { useResumeStore } from '@/state/useResumeStore'
import { Popover } from '@/shared/ui/Popover'

interface Props {
  onCreateBlank: (name?: string) => void
}

interface NameFormProps {
  resume?: Resume
  onConfirm: (name: string) => void
  onCancel: () => void
}

function ResumeNameForm({ resume, onConfirm, onCancel }: NameFormProps) {
  const [draft, setDraft] = useState(resume?.name ?? '')
  const inputRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const suggestion = resume && getSuggestedPdfFilename(resume)
  const clean = draft.trim()
  const creating = !resume

  useEffect(() => {
    inputRef.current?.closest('form')?.scrollIntoView({ block: 'nearest' })
  }, [])

  return (
    <form
      className="resume-list-item is-renaming"
      onSubmit={(event) => {
        // 回车与点击共用按钮，让 Popover 在新建后关闭，重命名后继续管理列表。
        event.preventDefault()
        confirmRef.current?.click()
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) {
          if (event.key === 'Enter') event.preventDefault()
          event.stopPropagation()
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          onCancel()
        }
      }}
    >
      <div className="resume-rename-row">
        <input
          id="resume-name-input"
          ref={inputRef}
          name="resume-name"
          aria-label="简历名称"
          placeholder={creating ? '简历名称（可选）' : '输入简历名称'}
          autoFocus
          value={draft}
          onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          ref={confirmRef}
          type="button"
          className="resume-item-action"
          disabled={!creating && !clean}
          aria-label="确认简历名称"
          title={creating ? '创建' : '确认'}
          data-popover-close={creating || undefined}
          onClick={() => onConfirm(clean)}
        >
          <Check size={15} />
        </button>
        <button type="button" className="resume-item-action" aria-label={creating ? '取消新建' : '取消重命名'} title="取消" onClick={onCancel}>
          <X size={15} />
        </button>
      </div>
      {suggestion && suggestion !== clean && suggestion !== resume.name ? (
        <button
          type="button"
          className="resume-name-suggestion"
          title={suggestion}
          onClick={() => { setDraft(suggestion); inputRef.current?.focus() }}
        >
          使用建议名称「{suggestion}」
        </button>
      ) : <p className="resume-rename-hint">名称只用于区分简历，不会显示在正文中</p>}
    </form>
  )
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })

function ResumeSwitcherMenu({ onCreateBlank }: Props) {
  const resumes = useResumeStore((s) => s.resumes)
  const currentId = useResumeStore((s) => s.currentId)
  const setCurrent = useResumeStore((s) => s.setCurrent)
  const duplicateResume = useResumeStore((s) => s.duplicateResume)
  const removeResume = useResumeStore((s) => s.removeResume)
  const renameResume = useResumeStore((s) => s.renameResume)
  const [editing, setEditing] = useState<{ kind: 'rename'; id: string } | { kind: 'create' } | null>(null)
  const newButtonRef = useRef<HTMLButtonElement>(null)
  const selectRefs = useRef(new Map<string, HTMLButtonElement>())

  const closeForm = () => {
    setEditing(null)
    requestAnimationFrame(() => {
      if (editing?.kind === 'rename') selectRefs.current.get(editing.id)?.focus()
      else newButtonRef.current?.focus()
    })
  }

  return (
    <div className="resume-menu">
      <div className="resume-menu-heading">
        <strong>我的简历</strong>
        <span>{resumes.length} 份</span>
      </div>
      <div className="resume-list" aria-label="简历列表">
        {resumes.length === 0 ? (
          <p className="resume-list-empty">暂无简历，点击下方新建。</p>
        ) : (
          resumes.map((resume) => {
            const isCurrent = resume.id === currentId
            if (editing?.kind === 'rename' && editing.id === resume.id) {
              return (
                <ResumeNameForm
                  key={resume.id}
                  resume={resume}
                  onCancel={closeForm}
                  onConfirm={(name) => { renameResume(resume.id, name); closeForm() }}
                />
              )
            }
            const updated = new Date(resume.updatedAt)
            return (
              <div key={resume.id} className="resume-list-item" data-active={isCurrent || undefined}>
                <button
                  ref={(el) => {
                    if (el) selectRefs.current.set(resume.id, el)
                    else selectRefs.current.delete(resume.id)
                  }}
                  type="button"
                  className="resume-item-select"
                  aria-current={isCurrent ? 'true' : undefined}
                  data-popover-close
                  data-popover-autofocus={isCurrent ? '' : undefined}
                  title={resume.name}
                  onClick={() => {
                    flushSync(flushActiveEditorDraft)
                    setEditing(null)
                    setCurrent(resume.id)
                  }}
                >
                  {isCurrent ? (
                    <Check size={14} className="resume-item-icon is-active" aria-hidden="true" />
                  ) : (
                    <FileText size={14} className="resume-item-icon" aria-hidden="true" />
                  )}
                  <span>
                    {resume.name}
                    {Number.isFinite(updated.getTime()) && (
                      <time dateTime={updated.toISOString()} aria-hidden="true">{dateFormat.format(updated)} 更新</time>
                    )}
                  </span>
                </button>
                <div className="resume-item-actions">
                  <button
                    type="button"
                    className="resume-item-action"
                    aria-label={`重命名：${resume.name}`}
                    title="重命名"
                    onClick={() => {
                      flushSync(flushActiveEditorDraft)
                      setEditing({ kind: 'rename', id: resume.id })
                    }}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="resume-item-action"
                    aria-label={`复制：${resume.name}`}
                    title="复制"
                    onClick={() => {
                      flushSync(flushActiveEditorDraft)
                      setEditing(null)
                      duplicateResume(resume.id)
                    }}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    className="resume-item-action is-danger"
                    aria-label={`删除：${resume.name}`}
                    title="删除"
                    onClick={() => {
                      if (confirm(`确定删除「${resume.name}」？删除后 8 秒内可以撤销。`)) {
                        flushSync(flushActiveEditorDraft)
                        setEditing(null)
                        removeResume(resume.id)
                      }
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
      <div className="resume-menu-footer">
        {editing?.kind === 'create' ? (
          <ResumeNameForm onCancel={closeForm} onConfirm={(name) => onCreateBlank(name || undefined)} />
        ) : (
          <button ref={newButtonRef} type="button" className="resume-new" onClick={() => setEditing({ kind: 'create' })}>
            <Plus size={15} />
            新建简历
          </button>
        )}
      </div>
    </div>
  )
}

export function ResumeSwitcher({ onCreateBlank }: Props) {
  const resumes = useResumeStore((s) => s.resumes)
  const currentId = useResumeStore((s) => s.currentId)
  const current = resumes.find((resume) => resume.id === currentId)

  return (
    <div className="document-switcher">
      <Popover
        ariaLabel="我的简历"
        trigger={
          <button type="button" className="document-trigger" aria-label={`当前简历：${current?.name ?? '未选择'}`}>
            <FileText size={15} />
            <span>{current?.name ?? '选择或新建简历'}</span>
            <ChevronDown size={12} />
          </button>
        }
      >
        <ResumeSwitcherMenu onCreateBlank={onCreateBlank} />
      </Popover>
    </div>
  )
}
