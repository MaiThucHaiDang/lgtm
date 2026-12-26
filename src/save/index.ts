import type { Worn } from '../content/shop'
import type { ItemId, LogEntry, RelicId } from '../engine/battle'
import type { Daily } from '../engine/daily'
import { review, type Card } from '../engine/srs'
import type { Wanted } from '../engine/wanted'
import { emptyLedger, type Ledger } from '../engine/wallet'
import type { Quests } from './quests'

export const SAVE_VERSION = 2

export interface Settings {
  music: number
  sfx: number
  vibrate: boolean
  shake: boolean
  calm: boolean
  bigText: boolean
  untimed: boolean
  /** Kiểu hình trong trận. Chưa chọn thì hỏi trước khi vào game. */
  graphics?: '2d' | '3d'
}

export interface LevelRecord {
  stars: number
  wins: number
  /** Thua liên tiếp từ lần thắng gần nhất, để nới tay đúng lúc. */
  lossStreak: number
  bestCombo: number
  /** Số lần học xong phần Học rồi đánh, và chương đang học dở. Bản lưu cũ chưa có hai mục này. */
  learned?: number
  chapter?: number
  /** Câu đã gặp ở trận gần nhất, để trận sau bốc câu khác. */
  recent?: string[]
  /** Khái niệm của màn, để Thị trấn biết toà nào sắp quên mà không phải tải nội dung. */
  teaches?: string[]
  /** Đã hạ ở chế độ Khó. */
  hard?: boolean
  /** Giây chơi thật, để chỉnh độ dài màn theo số liệu. */
  seconds: number
}

export interface Save {
  version: number
  /** Sổ thu chi. Số xu đang có là `balance(wallet)`. */
  wallet: Ledger
  /** Máy nào ghi, để gộp số đếm của nhiều máy mà không cộng nhầm hai lần. */
  device: string
  /** Lần thay đổi gần nhất, để biết lựa chọn (đồ đang mặc, ngày thi) của máy nào mới hơn. */
  touched: number
  /** Tài khoản Google của bản lưu này, nếu đã đăng nhập. */
  owner?: string
  /** Tên hiện trên bảng xếp hạng, do người chơi tự đặt. */
  nick?: string
  /** Số đếm cho nhiệm vụ ngày và tuần, riêng từng máy. */
  quests?: Quests
  /** Đồ dùng được tặng (mã quà) và đã xài (theo máy và món). Đồ mua nằm trong sổ chi. */
  gifts: Record<string, ItemId>
  used: Record<string, number>
  settings: Settings
  levels: Record<string, LevelRecord>
  cards: Record<string, Card>
  /** Đã học chương vỡ lòng chung chưa. */
  basics?: boolean
  /** Khái niệm đã xem thẻ, tức là đã mở trong Codex. */
  seen: string[]
  /** Điểm các lần thi thử, mới nhất ở cuối. Bản lưu cũ chưa có. */
  exams?: { at: number; score: number }[]
  /** Ngày thi do người chơi tự đặt, dạng 2027-01-31. Xoá đi thì là chuỗi rỗng, để gộp với máy khác không sống lại. */
  examDate?: string
  /** Học theo thứ tự nào: phần hay hỏi vấn đáp trước, hay từ đầu. */
  path?: 'exam' | 'start'
  daily?: Daily
  wanted?: Record<string, Wanted>
  /** Trang phục đã mua, đang mặc; đồ dùng còn lại, đang mang; di vật đang mang. */
  owned?: string[]
  worn?: Worn
  bag?: ItemId[]
  relics?: RelicId[]
  /** Điểm cao nhất từng đề ở Phòng Phản Biện. */
  critique?: Record<string, number>
  /** Điểm cao nhất từng chuyến ở Đường Thư. */
  trips?: Record<string, number>
  /** Điểm cao nhất khi kể lại từng chuyến bằng miệng. */
  tells?: Record<string, number>
  /** Huy chương đã được: bậc cao nhất, lúc được bậc đó, và bậc đang treo trong phòng trưng bày. */
  medals?: Record<string, { tier: number; at: number; hung: number }>
  /** Kỷ lục Leo Tháp Đêm. */
  climb?: { best: number; day: number }
}

const newDevice = () => Math.random().toString(36).slice(2, 10)

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  wallet: emptyLedger(),
  device: newDevice(),
  touched: 0,
  gifts: {},
  used: {},
  settings: { music: 0.7, sfx: 0.9, vibrate: true, shake: true, calm: false, bigText: false, untimed: false },
  levels: {},
  cards: {},
  seen: [],
})

export const emptyRecord = (): LevelRecord => ({ stars: 0, wins: 0, lossStreak: 0, bestCombo: 0, seconds: 0 })

/** Mỗi phần tử nâng bản lưu từ phiên bản i+1 lên i+2. Không bao giờ được xoá tiến độ. */
const upgrades: ((old: Record<string, unknown>) => Record<string, unknown>)[] = [
  // 1 → 2: số xu thành sổ thu chi; đồ dùng đang có thành quà.
  ({ coins, items, daily, ...rest }) => {
    const device = newDevice()
    const n = Math.round(Number(coins) || 0)
    const gifts: Record<string, string> = {}
    for (const [id, count] of Object.entries((items ?? {}) as Record<string, number>)) for (let i = 0; i < count; i++) gifts[`old:${device}:${id}:${i}`] = id
    const { done: _done, ...days } = (daily ?? {}) as Record<string, unknown>
    // Màn đã qua từ trước thì coi như đã nhận thưởng: ghi khoản 0 đồng để đánh lại không được tiền lần nữa.
    const income: Record<string, number> = n > 0 ? { [`old:${device}`]: n } : {}
    for (const [id, l] of Object.entries((rest['levels'] ?? {}) as Record<string, { wins?: number; learned?: number; hard?: boolean }>)) {
      if (l.learned) income[`lesson:${id}`] = 0
      if (l.wins) income[`win:${id}`] = 0
      if (l.hard) income[`hard:${id}`] = 0
    }
    return { ...rest, version: 2, device, wallet: { income, spend: {} }, gifts, used: {}, ...(daily ? { daily: days } : {}) }
  },
]

export function migrate(raw: unknown): Save {
  const base = emptySave()
  if (typeof raw !== 'object' || raw === null) return base
  let data = raw as Record<string, unknown>
  for (let v = Number(data['version'] ?? 1); v < SAVE_VERSION; v++) data = upgrades[v - 1]!(data)
  const s = data as Partial<Save>
  return { ...base, ...s, version: SAVE_VERSION, settings: { ...base.settings, ...s.settings } }
}

/** Còn mấy món: mua cộng được tặng, trừ đã xài ở mọi máy. */
export function itemCount(s: Pick<Save, 'wallet' | 'gifts' | 'used'>, id: ItemId): number {
  const bought = Object.keys(s.wallet.spend).filter((k) => k.startsWith(`item:${id}:`)).length
  const given = Object.values(s.gifts).filter((g) => g === id).length
  const gone = Object.entries(s.used).filter(([k]) => k.endsWith(`:${id}`)).reduce((n, [, v]) => n + v, 0)
  return Math.max(0, bought + given - gone)
}

export function applyLog(cards: Save['cards'], log: readonly LogEntry[], now: number, left: number | null = null): Save['cards'] {
  const next = { ...cards }
  for (const e of log) {
    const card = next[e.concept]
    // Phải mở thẻ khái niệm mới trả lời được thì chưa tính là nhớ: giữ nguyên hộp, hẹn ôn vẫn như cũ.
    next[e.concept] = card && e.correct && e.hint >= 2 ? { ...card, seen: card.seen + 1 } : review(card, e.correct, now, left)
  }
  return next
}

const DB = 'lgtm'
const STORE = 'save'

/** Giữ sẵn một kết nối: vừa đổi gì là lệnh ghi đi ngay, tắt game liền tay cũng không mất. */
let kept: Promise<IDBDatabase> | null = null
const open = () => (kept ??= new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => r.result.createObjectStore(STORE)
  r.onsuccess = () => {
    const drop = () => { kept = null }
    r.result.onclose = drop
    r.result.onversionchange = () => { r.result.close(); drop() }
    done(r.result)
  }
  r.onerror = () => { kept = null; fail(r.error) }
}))

async function run<T>(mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const work = (db: IDBDatabase) => new Promise<T>((done, fail) => {
    const tx = db.transaction(STORE, mode)
    const r = use(tx.objectStore(STORE))
    tx.oncomplete = () => done(r.result)
    tx.onerror = () => fail(tx.error)
    tx.onabort = () => fail(tx.error)
  })
  try {
    return await work(await open())
  } catch (e) {
    // Điện thoại có khi tự đóng kết nối lúc app nằm nền lâu: mở lại rồi thử thêm một lần.
    if (!(e instanceof DOMException) || e.name !== 'InvalidStateError') throw e
    kept = null
    return work(await open())
  }
}

/** Đọc hỏng thì không ghi gì nữa: thà quên trận này còn hơn đè bản trắng lên tiến độ cũ. */
let readable = true

export async function loadSave(): Promise<Save> {
  try {
    return migrate(await run('readonly', (s) => s.get('main')))
  } catch (e) {
    // Chế độ ẩn danh có thể cấm IndexedDB: vẫn chơi được, chỉ là không nhớ.
    readable = false
    console.warn('không đọc được bản lưu', e)
    return emptySave()
  }
}

/** Bản sao lưu: đúng nội dung bản lưu, thêm một dấu để nhận ra file của game. */
export const exportSave = (save: Save) => JSON.stringify({ game: 'lgtm', ...save }, null, 1)
const isBox = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
export function importSave(text: string): Save | null {
  try {
    const raw = JSON.parse(text) as { game?: string; levels?: unknown }
    if (raw.game !== 'lgtm' || !isBox(raw.levels)) return null
    const s = migrate(raw)
    // File bị sửa tay hay hỏng một mảng thì từ chối luôn, đừng để game vỡ sau khi đã nhận.
    const sound = [s.levels, s.cards, s.gifts, s.used, s.wallet, s.wallet.income, s.wallet.spend].every(isBox) && Object.values(s.levels).every(isBox) && Object.values(s.cards).every(isBox) && Array.isArray(s.seen)
    // Máy nhận file là một máy khác: mã riêng thì hai bên đếm việc và đồ dùng mới không đè nhau.
    return sound ? { ...s, device: newDevice() } : null
  } catch {
    return null
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Ghi lần lượt, để lần ghi sau không bị lần trước đè lên. */
export function storeSave(save: Save): Promise<unknown> {
  if (!readable) return queue
  queue = queue.then(() => run('readwrite', (s) => s.put(save, 'main'))).catch((e) => console.warn('không ghi được bản lưu', e))
  return queue
}
/** Hai người dùng chung một máy: tiến độ của ai cất riêng của người đó. */
export const keepAside = (owner: string, save: Save) => run('readwrite', (s) => s.put(save, `kept:${owner}`))
export async function takeAside(owner: string): Promise<Save | null> {
  const raw = await run('readonly', (s) => s.get(`kept:${owner}`))
  return raw ? migrate(raw) : null
}
export const askPersist = () => void navigator.storage?.persist?.()
