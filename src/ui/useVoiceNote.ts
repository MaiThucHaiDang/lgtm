import { useCallback, useEffect, useRef, useState } from 'react'

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

/**
 * Ghi lại lời mình nói để nghe lại ngay. Bản ghi chỉ nằm trong bộ nhớ trang này:
 * không lưu xuống máy, không gửi đi đâu, sang câu khác hay rời phòng là xoá.
 */
export function useVoiceNote() {
  const [state, setState] = useState<'idle' | 'on' | 'done' | 'denied'>('idle')
  const [url, setUrl] = useState<string | null>(null)
  const rec = useRef<MediaRecorder | null>(null)
  const last = useRef<string | null>(null)

  const forget = useCallback(() => {
    if (last.current) URL.revokeObjectURL(last.current)
    last.current = null
    setUrl(null)
  }, [])
  const stop = useCallback(() => { if (rec.current?.state === 'recording') rec.current.stop() }, [])
  const clear = useCallback(() => {
    const r = rec.current
    rec.current = null
    if (r) { r.ondataavailable = r.onstop = null; if (r.state === 'recording') r.stop(); for (const t of r.stream.getTracks()) t.stop() }
    forget()
    setState((s) => (s === 'denied' ? s : 'idle'))
  }, [forget])
  const start = useCallback(async () => {
    clear()
    try {
      const r = new MediaRecorder(await navigator.mediaDevices.getUserMedia({ audio: true }))
      const parts: Blob[] = []
      r.ondataavailable = (e) => { if (e.data.size > 0) parts.push(e.data) }
      r.onstop = () => {
        for (const t of r.stream.getTracks()) t.stop()
        last.current = URL.createObjectURL(new Blob(parts, { type: r.mimeType }))
        setUrl(last.current)
        setState('done')
      }
      rec.current = r
      r.start()
      setState('on')
    } catch {
      setState('denied')
    }
  }, [clear])
  useEffect(() => clear, [clear])
  return { state, url, start, stop, clear }
}
