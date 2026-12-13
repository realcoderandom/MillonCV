import { useEffect, useId, useRef, useState, type DragEvent } from 'react'
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react'
import type { Resume } from '@/resume/model'
import { useResumeStore } from '@/state/useResumeStore'
import { DEFAULT_PHOTO_WIDTH, MIN_PHOTO_WIDTH, MAX_PHOTO_WIDTH, normalizePhotoWidth } from '@/resume/photo'
import { resolveResumeTheme } from '@/templates/theme'
import { Button } from '@/shared/ui/Button'
import { Popover } from '@/shared/ui/Popover'
import { useResumePhoto } from './ResumePhotoProvider'

export function ResumePhotoControl({ resume, variant = 'toolbar' }: { resume: Resume; variant?: 'toolbar' | 'portrait' }) {
  const inputId = useId()
  const sizeId = useId()
  const zoomId = useId()
  const offsetXId = useId()
  const offsetYId = useId()
  const { photo, canUpload, busy, error, crop, upload, updateCrop, resetCrop, remove } = useResumePhoto()
  const setTheme = useResumeStore((state) => state.setTheme)
  const [draggingFile, setDraggingFile] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const theme = resolveResumeTheme(resume)
  const photoWidth = normalizePhotoWidth(theme.photoWidth) ?? DEFAULT_PHOTO_WIDTH
  const photoHeight = Math.round(photoWidth * 9 / 7)

  useEffect(() => {
    setDraggingFile(false)
  }, [resume.id, photo])

  const handleDragOver = (event: DragEvent) => {
    if (!canUpload || !event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    if (!draggingFile) setDraggingFile(true)
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDraggingFile(false)
    if (!canUpload) return
    const file = event.dataTransfer.files?.[0]
    if (file) upload(file)
  }

  const fileInput = (
    <input
      ref={fileInputRef}
      id={inputId}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      aria-label="上传证件照"
      className="sr-only"
      disabled={!canUpload}
      onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) upload(file)
      }}
    />
  )

  const cropModified = crop && (crop.zoom !== 1 || crop.offsetX !== 0 || crop.offsetY !== 0)

  // 表单区无照片时点击头像框直接一步打开文件选择，并支持直接拖入图片；有照片后弹出完整设置。
  if (variant === 'portrait' && !photo) {
    return (
      <div className="module-portrait-dropzone" data-dragging={draggingFile} onDragOver={handleDragOver} onDragLeave={() => setDraggingFile(false)} onDrop={handleDrop}>
        {fileInput}
        <button
          type="button"
          className="module-portrait-button"
          aria-label="添加证件照"
          title="点击或拖入图片上传证件照"
          disabled={!canUpload}
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={20} />
          <span>{busy ? '处理中…' : draggingFile ? '松开上传' : '添加照片'}</span>
          <small>点击或拖入</small>
          <span className="module-portrait-edit">上传照片</span>
        </button>
        {error && <p role="alert" className="module-portrait-error">{error}</p>}
      </div>
    )
  }

  return (
    <Popover
      ariaLabel="证件照设置"
      trigger={variant === 'portrait'
        ? <button type="button" className={`module-portrait-button has-photo${draggingFile ? ' is-dragging' : ''}`} aria-label="更换证件照" title="点击调整照片，或直接拖入新照片替换" onDragOver={handleDragOver} onDragLeave={() => setDraggingFile(false)} onDrop={handleDrop}><img src={photo} alt="当前证件照" /><span className="module-portrait-edit">{draggingFile ? '松开替换' : '更换照片'}</span></button>
        : <Button type="button" size="sm" className="preview-tool-button" aria-label="照片" title="上传、更换或移除证件照"><ImagePlus size={13} /><span className="preview-toolbar-label">照片</span></Button>}
    >
      <div className="photo-settings" data-dragging={draggingFile} onDragOver={handleDragOver} onDragLeave={() => setDraggingFile(false)} onDrop={handleDrop}>
        {photo ? <img className="photo-settings-preview" src={photo} alt="当前证件照" /> : <div className="photo-settings-empty">{draggingFile ? '松开上传' : '尚未添加照片'}</div>}
        <p>{photo && !crop ? '简历只保存裁切后的照片。如需重新裁切，请再次上传原图。' : '照片按 7:9 裁切，可拖入新照片替换。'}</p>
        {photo && crop && (
          <div className="photo-crop-settings">
            <div className="photo-crop-header">
              <span>裁切微调</span>
              <Button type="button" size="sm" disabled={busy || !cropModified} aria-label="重置照片裁切" onClick={resetCrop}><RotateCcw size={12} />重置</Button>
            </div>
            <div className="photo-crop-row">
              <label htmlFor={zoomId}>缩放</label>
              <output htmlFor={zoomId}>{crop.zoom.toFixed(2)}×</output>
              <input id={zoomId} type="range" min={1} max={2} step={0.05} value={crop.zoom} disabled={busy} onChange={(event) => updateCrop({ zoom: Number(event.target.value) })} />
            </div>
            <div className="photo-crop-row">
              <label htmlFor={offsetYId}>上下位置</label>
              <output htmlFor={offsetYId}>{Math.round(crop.offsetY * 100)}%</output>
              <input id={offsetYId} type="range" min={-1} max={1} step={0.05} value={crop.offsetY} disabled={busy} onChange={(event) => updateCrop({ offsetY: Number(event.target.value) })} />
            </div>
            <div className="photo-crop-row">
              <label htmlFor={offsetXId}>左右位置</label>
              <output htmlFor={offsetXId}>{Math.round(crop.offsetX * 100)}%</output>
              <input id={offsetXId} type="range" min={-1} max={1} step={0.05} value={crop.offsetX} disabled={busy} onChange={(event) => updateCrop({ offsetX: Number(event.target.value) })} />
            </div>
          </div>
        )}
        {photo && (
          <div className="layout-width-setting photo-size-setting">
            <label htmlFor={sizeId}>照片大小</label>
            <output htmlFor={sizeId}>{photoWidth} × {photoHeight} px</output>
            <input
              id={sizeId}
              type="range"
              aria-label="照片大小"
              aria-valuetext={`${photoWidth} × ${photoHeight} 像素，等比缩放`}
              min={MIN_PHOTO_WIDTH}
              max={MAX_PHOTO_WIDTH}
              step={1}
              value={photoWidth}
              disabled={busy}
              onChange={(event) => setTheme(resume.id, { photoWidth: Number(event.target.value) })}
            />
            <div className="photo-size-footer">
              <span>等比缩放，高度自动调整</span>
              <Button type="button" size="sm" disabled={busy || theme.photoWidth === undefined} aria-label="恢复默认照片大小" onClick={() => setTheme(resume.id, { photoWidth: undefined })}>恢复默认</Button>
            </div>
          </div>
        )}
        {fileInput}
        <div className="photo-settings-actions">
          <label htmlFor={inputId} className={`photo-upload-button ${!canUpload ? 'is-disabled' : ''}`} aria-disabled={!canUpload}>
            {busy ? '正在处理…' : photo ? '更换照片' : '上传照片'}
          </label>
          {photo && <Button type="button" size="sm" onClick={remove}><Trash2 size={13} />移除照片</Button>}
        </div>
        {!canUpload && <p>请先在编辑器中添加基本信息。</p>}
        {error && <p role="alert" className="photo-settings-error">{error}</p>}
      </div>
    </Popover>
  )
}
