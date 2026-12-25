import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { setVolumes } from '../audio'
import { progress, type Got } from '../save/progress'
import { emptySave, loadSave, storeSave, type Save, type Settings } from '../save'

interface Store {
  save: Save
  update: (change: (s: Save) => Save) => void
  setSettings: (change: Partial<Settings>) => void
  /** Vừa làm được một việc: ghi lại, nhận thưởng, báo nhiệm vụ vừa xong. Trả về những khoản thật sự nhận được. */
  gain: (act: Parameters<typeof progress>[2], /** Màn hình này tự hiện nhiệm vụ vừa xong rồi, khỏi báo lần nữa. */ shown?: boolean) => { got: Got[]; done: Got[] }
  /** Nhiệm vụ vừa xong, đang chờ hiện lên. */
  toasts: Got[]
  shiftToast: () => void
  /** Bản mới nhất ngay lúc này, và cách thay nó bằng bản vừa gộp với mạng (không tính là người chơi vừa đổi gì). */
  live: () => Save
  adopt: (change: (s: Save) => Save) => void
}

const StoreContext = createContext<Store | null>(null)
export const useStore = () => use(StoreContext)!

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function StoreProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<Save | null>(null)
  const stored = useRef<Save | null>(null)
  /** Bản mới nhất, để nhận thưởng tính ngay mà không phải đợi React vẽ lại. */
  const live = useRef<Save | null>(null)

  useEffect(() => {
    void loadSave().then((s) => {
      stored.current = s
      live.current = s
      setSave(s)
    })
  }, [])
  useEffect(() => {
    if (!save || save === stored.current) return
    stored.current = save
    void storeSave(save)
  }, [save])

  const put = useCallback((next: Save) => {
    live.current = { ...next, touched: Date.now() }
    setSave(live.current)
  }, [])
  const now = useCallback(() => live.current ?? emptySave(), [])
  const adopt = useCallback((change: (s: Save) => Save) => {
    live.current = change(live.current ?? emptySave())
    setSave(live.current)
  }, [])
  const update = useCallback((change: (s: Save) => Save) => put(change(live.current ?? emptySave())), [put])
  const [toasts, setToasts] = useState<Got[]>([])
  const gain = useCallback<Store['gain']>((act, shown) => {
    const { save: next, got, done } = progress(live.current ?? emptySave(), new Date(), act)
    put(next)
    if (done.length > 0 && !shown) setToasts((t) => [...t, ...done])
    return { got, done }
  }, [put])
  const shiftToast = useCallback(() => setToasts((t) => t.slice(1)), [])

  const settings = save?.settings
  useEffect(() => {
    if (!settings) return
    setVolumes(settings.music, settings.sfx)
    document.documentElement.classList.toggle('big-text', settings.bigText)
    document.documentElement.classList.toggle('calm', settings.calm || prefersCalm())
  }, [settings])

  const store = useMemo<Store | null>(
    () => save && { save, update, gain, toasts, shiftToast, live: now, adopt, setSettings: (change) => update((s) => ({ ...s, settings: { ...s.settings, ...change } })) },
    [save, update, gain, toasts, shiftToast, now, adopt],
  )
  // oxlint-disable-next-line react/refs -- mấy hàm trong này chỉ đọc ref lúc bấm hoặc trong effect, không đọc lúc vẽ
  return store && <StoreContext value={store}>{children}</StoreContext>
}

export const isCalm = (s: Settings) => s.calm || prefersCalm()
