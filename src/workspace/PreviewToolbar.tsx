// 模板、排版与分页控制共用预览工具栏，详细参数收入 Popover。
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, FileText, LoaderCircle, Palette, SlidersHorizontal, TriangleAlert, Undo2 } from 'lucide-react'
import { getTemplate } from '@/templates/registry'
import type { PreviewLayoutStatus } from '@/preview/layout'
import { useResumeStore } from '@/state/useResumeStore'
import { DEFAULT_THEME, FONT_OPTIONS, type Resume, type ThemeConfig } from '@/resume/model'
import { resolveResumeTheme } from '@/templates/theme'
import { Button } from '@/shared/ui/Button'
import { Popover } from '@/shared/ui/Popover'
import { Select } from '@/shared/ui/Select'
import { TemplatePicker } from './TemplatePicker'
import { ResumePhotoControl } from '@/editor/photo/ResumePhotoControl'
import { ThemeColorSettings } from './ThemeColorSettings'
import './pagination-controls.css'

interface Props {
  resume: Resume
  layoutStatus: PreviewLayoutStatus | null
}

interface PageNavigation {
  page: number
  onPageChange: (page: number) => void
  onShowBreak: () => void
  hasBreak: boolean
}

interface ToolbarProps extends Props, PageNavigation {
  onEdit: () => void
  viewControls?: ReactNode
}

const FONT_SIZE_OPTIONS = [11, 12, 13, 14, 15, 16, 17, 18]
const H1_OPTIONS = [20, 22, 24, 26, 28, 30, 32, 34, 36]
const H2_OPTIONS = [14, 15, 16, 17, 18, 19, 20, 22, 24]
const H3_OPTIONS = [12, 13, 14, 15, 16, 17, 18]
const MARGIN_OPTIONS = [20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64]
const LINE_HEIGHT_OPTIONS = [1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0]
const SECTION_GAP_OPTIONS = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40]
const TYPOGRAPHY_FIELDS = ['fontFamily', 'fontSize', 'margin', 'lineHeight', 'sectionGap', 'h1Size', 'h2Size', 'h3Size'] as const

type PageSpacing = Pick<ThemeConfig, 'fontSize' | 'lineHeight' | 'margin'>
const COMPACT_SPACING = { fontSize: 12, lineHeight: 1.4, margin: 28 }
const SIZE_PRESETS = [
  { id: 'compact', label: '紧凑', ...COMPACT_SPACING },
  { id: 'standard', label: '标准', fontSize: 14, lineHeight: 1.6, margin: 40 },
  { id: 'loose', label: '宽松', fontSize: 15, lineHeight: 1.8, margin: 48 },
] as const

// 模板可以使用非整数排版参数，控件必须如实显示当前值。
const numericOptions = (opts: number[], current: number | undefined, unit = 'px') =>
  [...new Set(current === undefined ? opts : [...opts, current])].sort((a, b) => a - b)
    .map((value) => ({ value: String(value), label: `${value}${unit}` }))

const headingSizeOptions = (opts: number[], current?: number, recommended?: number) => [
  { value: '', label: recommended ? `默认（${recommended}px）` : '默认' },
  ...numericOptions(opts, current),
]

function Field({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <label className={`preview-setting-field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

export function PreviewToolbar({ resume, layoutStatus, onEdit, viewControls, ...navigation }: ToolbarProps) {
  const setTheme = useResumeStore((s) => s.setTheme)
  const t = resolveResumeTheme(resume)
  const template = getTemplate(resume.template)
  const independent = template.themeScope === 'template'
  const stored: Partial<ThemeConfig> = independent ? resume.templateThemeOverrides?.[template.id] ?? {} : t
  const recommended = independent ? template.defaultTheme : undefined
  const toolButtonCls = 'preview-tool-button'
  // 仅重置本面板管理的字段。独立模板清除显式覆盖后，继续继承模板默认值。
  const defaults: Partial<ThemeConfig> = independent ? {} : DEFAULT_THEME
  const defaultTypography = TYPOGRAPHY_FIELDS.every((field) =>
    stored[field] === defaults[field] || (!independent && field === 'fontFamily' && stored.fontFamily === undefined))
  const resetTypography = () => setTheme(resume.id, Object.fromEntries(TYPOGRAPHY_FIELDS.map((field) => [field, defaults[field]])))
  const activePreset = SIZE_PRESETS.find(
    (p) => t.fontSize === p.fontSize && t.lineHeight === p.lineHeight && t.margin === p.margin,
  )

  return (
    <div className="preview-toolbar">
      <div className="preview-tools">
        <TemplatePicker resume={resume} />
        <span className="preview-tool-divider" />
        <ResumePhotoControl resume={resume} />
        <Popover
          ariaLabel="风格设置"
          trigger={
            <Button type="button" size="sm" title="选择主题色与整套风格" className={toolButtonCls} aria-label="主色与风格">
              <Palette size={13} strokeWidth={1.75} />
              <span className="preview-toolbar-label">配色</span>
            </Button>
          }
        >
          <ThemeColorSettings resume={resume} />
        </Popover>

        <Popover
          ariaLabel="排版设置"
          trigger={
            <Button type="button" size="sm" title="调整字体、字号、间距与标题" className={toolButtonCls} aria-label="排版">
              <SlidersHorizontal size={13} strokeWidth={1.75} />
              <span className="preview-toolbar-label">排版</span>
            </Button>
          }
        >
          <div className="typography-settings flex w-[336px] flex-col gap-4">
            <div className="typography-presets flex items-center gap-1">
              <span className="mr-1 text-[12px] text-[var(--muted)]">排版预设</span>
              {SIZE_PRESETS.map((preset) => (
                <Button
                  key={preset.id}
                  type="button"
                  size="sm"
                  active={activePreset?.id === preset.id}
                  aria-pressed={activePreset?.id === preset.id}
                  title={`排版预设：${preset.label}（字号 ${preset.fontSize}px / 行高 ${preset.lineHeight} / 边距 ${preset.margin}px）`}
                  onClick={() => setTheme(resume.id, {
                    fontSize: preset.fontSize,
                    lineHeight: preset.lineHeight,
                    margin: preset.margin,
                  })}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3">
              <Field label="字体" className="col-span-2 w-full">
                <Select
                  aria-label="字体"
                  padRight="22px"
                  value={t.fontFamily ?? 'sans'}
                  onChange={(value) => setTheme(resume.id, { fontFamily: value })}
                  options={FONT_OPTIONS.map((font) => ({ value: font.id, label: font.label, style: { fontFamily: font.stack } }))}
                />
              </Field>
              <Field label="正文" className="w-full">
                <Select aria-label="正文字号" padRight="22px" value={String(t.fontSize)} onChange={(value) => setTheme(resume.id, { fontSize: Number(value) })} options={numericOptions(FONT_SIZE_OPTIONS, t.fontSize)} />
              </Field>
              <Field label="边距" className="w-full">
                <Select aria-label="边距" padRight="22px" value={String(t.margin)} onChange={(value) => setTheme(resume.id, { margin: Number(value) })} options={numericOptions(MARGIN_OPTIONS, t.margin)} />
              </Field>
              <Field label="行高" className="w-full">
                <Select aria-label="行高" padRight="22px" value={String(t.lineHeight)} onChange={(value) => setTheme(resume.id, { lineHeight: Number(value) })} options={numericOptions(LINE_HEIGHT_OPTIONS, t.lineHeight, '')} />
              </Field>
              <Field label="模块间距" className="w-full">
                <Select aria-label="模块间距" padRight="22px" value={stored.sectionGap ? String(stored.sectionGap) : ''} onChange={(value) => setTheme(resume.id, { sectionGap: value ? Number(value) : undefined })} options={headingSizeOptions(SECTION_GAP_OPTIONS, stored.sectionGap, recommended?.sectionGap)} />
              </Field>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Field label="姓名" className="w-full">
                <Select aria-label="H1 字号" padRight="22px" value={stored.h1Size ? String(stored.h1Size) : ''} onChange={(value) => setTheme(resume.id, { h1Size: value ? Number(value) : undefined })} options={headingSizeOptions(H1_OPTIONS, stored.h1Size, recommended?.h1Size)} />
              </Field>
              <Field label="章节" className="w-full">
                <Select aria-label="H2 字号" padRight="22px" value={stored.h2Size ? String(stored.h2Size) : ''} onChange={(value) => setTheme(resume.id, { h2Size: value ? Number(value) : undefined })} options={headingSizeOptions(H2_OPTIONS, stored.h2Size, recommended?.h2Size)} />
              </Field>
              <Field label="条目" className="w-full">
                <Select aria-label="H3 字号" padRight="22px" value={stored.h3Size ? String(stored.h3Size) : ''} onChange={(value) => setTheme(resume.id, { h3Size: value ? Number(value) : undefined })} options={headingSizeOptions(H3_OPTIONS, stored.h3Size, recommended?.h3Size)} />
              </Field>
            </div>
            <div className="flex justify-end border-t border-[var(--border)] pt-3">
              <Button type="button" size="sm" className={toolButtonCls} title="恢复默认排版，保留配色和照片大小" disabled={defaultTypography} onClick={resetTypography}>
                <Undo2 size={13} strokeWidth={1.75} /> 恢复默认
              </Button>
            </div>
          </div>
        </Popover>
      </div>
      <div className="preview-navigation">
        <PreviewHeader
          key={`${resume.id}:${resume.template}`}
          resume={resume}
          layoutStatus={layoutStatus}
          compact={activePreset?.id === 'compact'}
          stored={stored}
          {...navigation}
        />
        {viewControls}
        <button type="button" className="preview-back-button" aria-label="返回编辑" onClick={onEdit}><ArrowLeft size={15} /><span>编辑</span></button>
      </div>
    </div>
  )
}

function currentLayout(resume: Resume, status: PreviewLayoutStatus | null) {
  return status?.resumeId === resume.id && !status.pending ? status : null
}

function layoutFeedback(status: PreviewLayoutStatus | null) {
  if (!status) return { Icon: LoaderCircle, label: '正在测量页面…' }
  if (status.error) return { Icon: CircleAlert, label: '分页失败，请刷新页面重试', warning: true }
  if (status.result === 'compressed') return { Icon: CheckCircle2, label: `已压缩 ${status.compressionPercent}%` }
  if (status.result === 'overflow') return { Icon: TriangleAlert, label: `超出一页，保留 ${status.pageCount} 页`, warning: true }
  if (status.result === 'fits') return { Icon: CheckCircle2, label: '内容适合一页，无需压缩' }
  return { Icon: FileText, label: '智能一页未开启' }
}

interface HeaderProps extends Props, PageNavigation {
  compact: boolean
  stored: Partial<PageSpacing>
}

export function PreviewHeader({ resume, layoutStatus, compact, stored, page, onPageChange, onShowBreak, hasBreak }: HeaderProps) {
  const autoOnePage = useResumeStore((s) => s.autoOnePage)
  const setAutoOnePage = useResumeStore((s) => s.setAutoOnePage)
  const setTheme = useResumeStore((s) => s.setTheme)
  const [previous, setPrevious] = useState<Partial<PageSpacing> | null>(null)
  // 仅在本简历、本模板仍使用这次紧凑设置时提供还原，不覆盖后续手动调节。
  useEffect(() => {
    if (!compact) setPrevious(null)
  }, [compact])

  const restore = compact && previous
  const toggleCompact = () => {
    if (restore) {
      setTheme(resume.id, restore)
      setPrevious(null)
      return
    }
    // 保留独立模板的缺省项。还原时用 undefined 删除本次新增的覆盖。
    const { fontSize, lineHeight, margin } = stored
    setPrevious({ fontSize, lineHeight, margin })
    setTheme(resume.id, COMPACT_SPACING)
  }

  const status = currentLayout(resume, layoutStatus)
  const total = status && !status.error ? status.pageCount : 0
  const current = Math.min(total, Math.max(1, page))
  const { label, warning } = layoutFeedback(status)
  const pageLabel = total ? `${total}页，当前第 ${current} 页，${label}` : label

  return (
    <>
      <Popover
        ariaLabel="分页详情"
        align="right"
        trigger={
          <button type="button" className="page-count-button" title={restore ? '分页详情 · 可还原排版' : '分页详情'} aria-label={pageLabel}>
            {status?.error ? '分页失败' : total ? `${current} / ${total}` : '测量中'}
            <ChevronDown size={12} aria-hidden="true" />
          </button>
        }
      >
        <div className="pagination-details">
          {total > 0 && <div className="pagination-navigation">
            <button type="button" className="ui-icon-button" aria-label="上一页" title="上一页" disabled={current <= 1} onClick={() => onPageChange(current - 1)}><ChevronLeft size={16} /></button>
            <strong aria-live="polite">第 {current} 页，共 {total} 页</strong>
            <button type="button" className="ui-icon-button" aria-label="下一页" title="下一页" disabled={current >= total} onClick={() => onPageChange(current + 1)}><ChevronRight size={16} /></button>
          </div>}
          <p className={warning ? 'pagination-warning' : ''}>{label}</p>
          {status?.result === 'compressed' && (
            <dl>
              <dt>页数</dt><dd>{status.rawPageCount} 页 → {status.pageCount} 页</dd>
              <dt>正文字号</dt><dd>{status.original.fontSize}px → {status.rendered.fontSize}px</dd>
              <dt>页边距</dt><dd>{status.original.margin}px → {status.rendered.margin}px</dd>
              <dt>行高</dt><dd>{status.original.lineHeight} → {status.rendered.lineHeight}</dd>
            </dl>
          )}
          {status?.result === 'overflow' && <p>已保留原字号，可按多页导出。</p>}
          {status?.result === 'off' && total > 1 && <p>略超一页时，可开启智能一页自动收紧排版。</p>}
          {(total > 1 || restore) && <div className="pagination-actions">
            {total > 1 && hasBreak && <Button type="button" size="sm" data-popover-close onClick={onShowBreak}>查看跨页处</Button>}
            <Button type="button" size="sm" disabled={compact && !restore} onClick={toggleCompact}>
              {restore ? <><Undo2 size={13} />还原排版</> : compact ? '已使用紧凑排版' : '使用紧凑排版'}
            </Button>
          </div>}
        </div>
      </Popover>
      <button type="button" className="smart-page-toggle" aria-pressed={autoOnePage} aria-label={`智能一页：${autoOnePage ? '已开启' : '未开启'}`} title="内容略超一页时自动压缩到一页" onClick={() => setAutoOnePage(!autoOnePage)}>
        <span><span className="smart-page-prefix">智能</span>一页</span><span className="smart-page-track" aria-hidden="true" />
      </button>
    </>
  )
}

export function PreviewStatusBar({ resume, layoutStatus }: Props) {
  const status = currentLayout(resume, layoutStatus)
  const { Icon, label, warning } = layoutFeedback(status)
  return (
    <footer className={`preview-status-bar ${warning ? 'has-overflow' : ''}`}>
      <span className="preview-result" role="status" aria-live="polite"><Icon size={13} aria-hidden="true" className={!status ? 'motion-safe:animate-spin' : ''} />{label}</span>
      <span className="preview-interaction-hint">点击内容定位编辑 · A4</span>
    </footer>
  )
}
