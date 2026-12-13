import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Resume } from '@/resume/model'
import { isResumePhoto, prepareResumePhoto, type PhotoCropOptions } from '@/resume/photo'
import { flushActiveEditorDraft } from '@/state/editing/editorDraft'
import { useResumeStore } from '@/state/useResumeStore'

type Crop = Required<PhotoCropOptions>
const DEFAULT_CROP: Crop = { zoom: 1, offsetX: 0, offsetY: 0 }

interface Source {
  resumeId: string
  basicsId: string
  photo: string
  file: File
  crop: Crop
}

interface PhotoControls {
  photo?: string
  canUpload: boolean
  busy: boolean
  error: string
  crop: Crop | null
  upload: (file: File) => void
  updateCrop: (patch: PhotoCropOptions) => void
  resetCrop: () => void
  remove: () => void
}

const PhotoContext = createContext<PhotoControls | null>(null)

export function useResumePhoto() {
  const controls = useContext(PhotoContext)
  if (!controls) throw new Error('证件照控件需要在 ResumePhotoProvider 内使用。')
  return controls
}

// 头像和工具栏共用本次上传的原图。仅处理后的 JPEG 进入正文和快照。
export function ResumePhotoProvider({ resume, children }: { resume: Resume; children: ReactNode }) {
  const [source, setSource] = useState<Source | null>(null)
  const [pending, setPending] = useState<Crop | null>(null)
  const [error, setError] = useState('')
  const request = useRef(0)
  const resumeId = resume.id
  const basics = resume.sections.find(section => section.type === 'basics')
  const basicsId = basics?.id
  const photo = isResumePhoto(basics?.data.photo) ? basics.data.photo : undefined

  // 切换简历、恢复快照、撤销或从源码替换图片时，同步释放不再匹配的原图。
  useLayoutEffect(() => {
    setSource(prev => prev?.resumeId === resumeId && prev.basicsId === basicsId && prev.photo === photo ? prev : null)
    setPending(null)
    setError('')
    return () => { request.current += 1 }
  }, [resumeId, basicsId, photo])

  const commit = (sequence: number, next: Source | null) => {
    if (sequence !== request.current) return
    flushSync(flushActiveEditorDraft)
    // 提交草稿本身也可能替换基本信息，异步解码的结果不能覆盖更新后的照片。
    const state = useResumeStore.getState()
    if (sequence !== request.current || state.currentId !== resumeId) return
    const latest = state.resumes.find(item => item.id === resumeId)?.sections.find(section => section.type === 'basics')
    if (!latest || latest.id !== basicsId || latest.data.photo !== photo) return
    setSource(next)
    state.setPhoto(resumeId, next?.photo)
  }

  const process = async (file: File, crop: Crop) => {
    if (!basicsId) return
    const sequence = ++request.current
    setPending(crop)
    setError('')
    try {
      const result = await prepareResumePhoto(file, crop)
      commit(sequence, { resumeId, basicsId, photo: result, file, crop })
    } catch (cause) {
      if (sequence === request.current) setError(cause instanceof Error ? cause.message : '照片处理失败，请重试。')
    } finally {
      if (sequence === request.current) setPending(null)
    }
  }

  return <PhotoContext.Provider value={{
    photo,
    canUpload: Boolean(basicsId),
    busy: Boolean(pending),
    error,
    crop: source ? pending ?? source.crop : null,
    upload(file) { void process(file, DEFAULT_CROP) },
    updateCrop(patch) { if (source) void process(source.file, { ...source.crop, ...patch }) },
    resetCrop() { if (source) void process(source.file, DEFAULT_CROP) },
    remove() {
      setError('')
      setPending(null)
      commit(++request.current, null)
    },
  }}>{children}</PhotoContext.Provider>
}
