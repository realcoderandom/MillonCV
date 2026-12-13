import { ChevronDown, Maximize, Minimize, Minus, Plus } from 'lucide-react'
import { Popover } from '@/shared/ui/Popover'

interface Props {
  zoom?: number
  scale: number
  fullscreen: boolean
  onZoom: (zoom?: number) => void
  onToggleFullscreen: () => void
}

export function PreviewZoom({ zoom, scale, fullscreen, onZoom, onToggleFullscreen }: Props) {
  const percent = Math.round(scale * 100)
  const label = fullscreen ? '退出全屏预览' : '全屏预览'
  const ScreenIcon = fullscreen ? Minimize : Maximize
  return <div className="preview-zoom">
    <Popover align="right" ariaLabel="调整预览缩放" trigger={
      <button type="button" className="preview-zoom-trigger" title={`预览缩放 · ${percent}%`} aria-label="预览缩放">
        {zoom === undefined ? '适宽' : `${percent}%`}<ChevronDown size={12} />
      </button>
    }>
      <div className="zoom-options">
        <div className="zoom-value">预览缩放 <output htmlFor="preview-zoom-slider">{percent}%</output></div>
        <div className="zoom-slider">
          <button type="button" className="ui-icon-button" aria-label="缩小预览" disabled={percent <= 25} onClick={() => onZoom(Math.max(25, percent - 10) / 100)}><Minus size={16} /></button>
          <input id="preview-zoom-slider" aria-label="缩放比例" aria-valuetext={`${percent}%`} type="range" min="25" max="200" value={percent} onChange={(event) => onZoom(Number(event.target.value) / 100)} />
          <button type="button" className="ui-icon-button" aria-label="放大预览" disabled={percent >= 200} onClick={() => onZoom(Math.min(200, percent + 10) / 100)}><Plus size={16} /></button>
        </div>
        <div className="zoom-presets">
          {[undefined, .75, 1, 1.25].map(value => (
            <button key={value ?? 'fit'} type="button" className="ui-button ui-button-sm" data-popover-close aria-pressed={zoom === value} onClick={() => onZoom(value)}>
              {value ? `${value * 100}%` : '适宽'}
            </button>
          ))}
        </div>
      </div>
    </Popover>
    <button type="button" className="ui-icon-button preview-fullscreen" aria-label={label} title={label} onClick={onToggleFullscreen}><ScreenIcon size={16} /></button>
  </div>
}
