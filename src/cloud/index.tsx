import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { rankStars, type Row } from '../engine/rank'
import { emptySave, keepAside, migrate, takeAside, type Save } from '../save'
import { mergeSave } from '../save/merge'
import { useStore } from '../ui/store'
import { config } from './config'

type Api = typeof import('./firebase')
let api: Promise<Api> | null = null
/** Thư viện Firebase chỉ tải khi người chơi có đăng nhập: ai chơi không cần mạng thì không tốn gì. */
const firebase = () => (api ??= import('./firebase').catch((e: unknown) => { api = null; throw e }))
const FLAG = 'lgtm-signed-in'

export type Sync = 'idle' | 'busy' | 'ok' | 'offline'
interface User { uid: string; email: string | null }
interface Cloud {
  on: boolean
  user: User | null
  /** Lần trước đã đăng nhập, đang chờ Google nhận lại (hoặc đang mất mạng). */
  pending: boolean
  sync: Sync
  syncedAt: number
  warm: () => void
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  erase: () => Promise<void>
  syncNow: () => Promise<void>
  /** `stamp` là lần đồng bộ gần nhất: đồng bộ xong thì bảng đã khác. */
  board: (stamp: number) => Promise<Row[]>
}
const CloudContext = createContext<Cloud | null>(null)
export const useCloud = () => use(CloudContext)!

let last: { stamp: number; rows: Promise<Row[]> } | null = null
/** Mỗi lần đồng bộ chỉ tải bảng một lượt, dù người chơi ra vào trang bao nhiêu lần. */
function board(stamp: number): Promise<Row[]> {
  if (last?.stamp === stamp) return last.rows
  const rows = firebase().then((f) => f.board())
  last = { stamp, rows }
  rows.catch(() => { last = null })
  return rows
}

/** Tên trên bảng xếp hạng. Không lấy tên thật từ Google: người chơi muốn hiện tên gì thì tự đặt. */
export const nickOf = (s: Pick<Save, 'nick'>, uid: string) => s.nick?.trim() || `Reviewer ${uid.slice(-4).toUpperCase()}`
export const NICK_MAX = 20

export function CloudProvider({ children }: { children: ReactNode }) {
  const { live, adopt, save } = useStore()
  const [user, setUser] = useState<User | null>(null)
  const [sync, setSync] = useState<Sync>('idle')
  const [syncedAt, setSyncedAt] = useState(0)
  const [wanted, setWanted] = useState(() => !!config && localStorage.getItem(FLAG) === '1')
  const synced = useRef(-1)
  const running = useRef<Promise<void> | null>(null)

  const syncNow = useCallback(async () => {
    if (!user) return
    if (running.current) return running.current
    const run = async () => {
      setSync('busy')
      try {
        const { exchange } = await firebase()
        // Máy này đang giữ tiến độ của người khác: cất riêng ra, không trộn vào tài khoản mới.
        const mine = live()
        if (mine.owner && mine.owner !== user.uid) {
          await keepAside(mine.owner, mine)
          const back = await takeAside(user.uid)
          adopt(() => ({ ...(back ?? emptySave()), settings: mine.settings, owner: user.uid }))
        }
        const data = await exchange(user.uid, (cloud) => {
          const local = live()
          const next = { ...(cloud ? mergeSave(local, migrate(JSON.parse(cloud))) : local), owner: user.uid }
          return { data: JSON.stringify(next), card: { name: nickOf(next, user.uid).slice(0, NICK_MAX), stars: rankStars(next.wallet), suit: next.worn?.suit ?? null } }
        })
        // Trong lúc chờ mạng người chơi có thể vừa làm thêm việc: gộp với bản mới nhất chứ không đè.
        const before = live().touched
        adopt((s) => ({ ...mergeSave(s, migrate(JSON.parse(data))), owner: user.uid }))
        synced.current = before
        setSync('ok')
        setSyncedAt(Date.now())
      } catch (e) {
        console.warn('chưa đồng bộ được, lát nữa thử lại', e)
        setSync('offline')
      }
    }
    running.current = run().finally(() => { running.current = null })
    return running.current
  }, [user, live, adopt])

  useEffect(() => {
    if (!wanted) return
    let stop = () => {}
    let gone = false
    void firebase().then((f) => {
      if (gone) return
      stop = f.watch((u) => {
        setUser(u && { uid: u.uid, email: u.email })
        if (u) return localStorage.setItem(FLAG, '1')
        // Google trả lời là không còn phiên nào (hết hạn, xoá dữ liệu trang…): thôi chờ, để nút đăng nhập hiện lại.
        localStorage.removeItem(FLAG)
        setWanted(false)
      })
    }).catch(() => setSync('offline'))
    return () => { gone = true; stop() }
  }, [wanted])

  // Đồng bộ lúc vừa đăng nhập, lúc có mạng lại, và lúc rời game.
  useEffect(() => {
    if (!user) return
    void syncNow()
    const onHide = () => { if (document.hidden && live().touched !== synced.current) void syncNow() }
    const onNet = () => void syncNow()
    window.addEventListener('online', onNet)
    document.addEventListener('visibilitychange', onHide)
    return () => { window.removeEventListener('online', onNet); document.removeEventListener('visibilitychange', onHide) }
  }, [user, syncNow, live])

  // Đang chơi thì chờ yên 20 giây mới gửi, để một trận đánh chỉ tốn một lần ghi.
  useEffect(() => {
    if (!user || save.touched === synced.current) return
    const timer = window.setTimeout(() => void syncNow(), 20_000)
    return () => window.clearTimeout(timer)
  }, [user, save.touched, syncNow])

  const cloud = useMemo<Cloud>(() => ({
    on: !!config,
    user, pending: wanted && !user, sync, syncedAt, syncNow,
    warm: () => { if (config) void firebase().catch(() => {}) },
    signIn: async () => { const f = await firebase(); await f.signIn(); setWanted(true) },
    signOut: async () => { await syncNow(); const f = await firebase(); await f.leave(); localStorage.removeItem(FLAG); setUser(null); setWanted(false); setSync('idle') },
    erase: async () => { const f = await firebase(); await f.erase(user!.uid); localStorage.removeItem(FLAG); setUser(null); setWanted(false); setSync('idle') },
    board,
  }), [user, wanted, sync, syncedAt, syncNow])
  return <CloudContext value={cloud}>{children}</CloudContext>
}
