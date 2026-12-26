import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { setVolumes } from '../audio'
import { progress, type Got } from '../save/progress'
import { award, type Medal } from '../save/medals'
import { mergeSave } from '../save/merge'
import { emptySave, loadSave, storeSave, type Save, type Settings } from '../save'

export type Toast = Got | { medal: Medal }

interface Store {
  save: Save
  update: (change: (s: Save) => Save) => void
  setSettings: (change: Partial<Settings>) => void
  /** Vừa làm được một việc: ghi lại, nhận thưởng, báo nhiệm vụ vừa xong. Trả về những khoản thật sự nhận được. */
  gain: (act: Parameters<typeof progress>[2], /** Màn hình này tự hiện nhiệm vụ vừa xong rồi, khỏi báo lần nữa. */ shown?: boolean) => { got: Got[]; done: Got[]; medals: Medal[] }
  /** Nhiệm vụ vừa xong và huy chương vừa được, đang chờ hiện lên. */
  toasts: Toast[]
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
  // Mở hai cửa sổ cùng lúc: bên nào vừa đổi thì nói cho bên kia gộp vào, để không bên nào ghi đè mất phần của bên nào.
  const wire = useRef<BroadcastChannel | null>(null)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const c = new BroadcastChannel('lgtm-save')
    c.onmessage = (e: MessageEvent<Save>) => {
      const mine = live.current
      // Cửa sổ kia vừa đổi sang tài khoản khác: đừng trộn tiến độ của hai người.
      if (!mine || (mine.owner && e.data.owner && mine.owner !== e.data.owner)) return
      // Cùng một máy nên thiết lập cũng theo bên vừa đổi, không thì lần ghi sau của bên này xoá mất.
      // Mã máy khác nhau nghĩa là bên kia vừa khôi phục file sao lưu: theo hẳn bản đó, gộp thì tiến độ cũ sống lại.
      live.current = e.data.device !== mine.device ? e.data : { ...mergeSave(mine, e.data), settings: e.data.settings }
      setSave(live.current)
    }
    wire.current = c
    return () => { c.close(); wire.current = null }
  }, [])
  useEffect(() => {
    if (!save || save === stored.current) return
    stored.current = save
    void storeSave(save)
  }, [save])

  const [toasts, setToasts] = useState<Toast[]>([])
  /** Mọi thay đổi của người chơi đi qua đây, nên huy chương được ở đâu cũng thấy: đánh boss, mua áo hay leo tháp. */
  const put = useCallback((next: Save, shown?: boolean) => {
    const at = Date.now()
    const { save: saved, won } = award(live.current ?? emptySave(), next, at)
    live.current = { ...saved, touched: at }
    setSave(live.current)
    wire.current?.postMessage(live.current)
    // Nhập bản sao lưu là được cả đống một lúc: báo vài cái thôi, còn lại chờ sẵn trong khay.
    if (won.length > 0 && !shown) setToasts((t) => [...t, ...won.slice(0, 3).map((medal) => ({ medal }))])
    return won
  }, [])
  const now = useCallback(() => live.current ?? emptySave(), [])
  const adopt = useCallback((change: (s: Save) => Save) => {
    live.current = change(live.current ?? emptySave())
    setSave(live.current)
  }, [])
  const update = useCallback((change: (s: Save) => Save) => { put(change(live.current ?? emptySave())) }, [put])
  const gain = useCallback<Store['gain']>((act, shown) => {
    const { save: next, got, done } = progress(live.current ?? emptySave(), new Date(), act)
    if (done.length > 0 && !shown) setToasts((t) => [...t, ...done])
    return { got, done, medals: put(next, shown) }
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
