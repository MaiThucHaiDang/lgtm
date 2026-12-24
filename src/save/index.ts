import type { Worn } from '../content/shop'
import type { ItemId, LogEntry, RelicId } from '../engine/battle'
import type { Daily } from '../engine/daily'
import { review, type Card } from '../engine/srs'
import type { Wanted } from '../engine/wanted'

export const SAVE_VERSION = 1

export interface Settings {
  music: number
  sfx: number
  vibrate: boolean
  shake: boolean
  calm: boolean
  bigText: boolean
  untimed: boolean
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
  coins: number
  settings: Settings
  levels: Record<string, LevelRecord>
  cards: Record<string, Card>
  /** Đã học chương vỡ lòng chung chưa. */
  basics?: boolean
  /** Khái niệm đã xem thẻ, tức là đã mở trong Codex. */
  seen: string[]
  /** Điểm các lần thi thử, mới nhất ở cuối. Bản lưu cũ chưa có. */
  exams?: { at: number; score: number }[]
  /** Ngày thi do người chơi tự đặt, dạng 2027-01-31. */
  examDate?: string
  /** Học theo thứ tự nào: phần hay hỏi vấn đáp trước, hay từ đầu. */
  path?: 'exam' | 'start'
  daily?: Daily
  wanted?: Record<string, Wanted>
  /** Trang phục đã mua, đang mặc; đồ dùng còn lại, đang mang; di vật đang mang. */
  owned?: string[]
  worn?: Worn
  items?: Partial<Record<ItemId, number>>
  bag?: ItemId[]
  relics?: RelicId[]
  /** Điểm cao nhất từng đề ở Phòng Phản Biện. */
  critique?: Record<string, number>
  /** Điểm cao nhất từng chuyến ở Đường Thư. */
  trips?: Record<string, number>
  /** Kỷ lục Leo Tháp Đêm. */
  climb?: { best: number; day: number }
}

export const emptySave = (): Save => ({
  version: SAVE_VERSION,
  coins: 0,
  settings: { music: 0.7, sfx: 0.9, vibrate: true, shake: true, calm: false, bigText: false, untimed: false },
  levels: {},
  cards: {},
  seen: [],
})

export const emptyRecord = (): LevelRecord => ({ stars: 0, wins: 0, lossStreak: 0, bestCombo: 0, seconds: 0 })

/** Mỗi phần tử nâng bản lưu từ phiên bản i+1 lên i+2. Không bao giờ được xoá tiến độ. */
const upgrades: ((old: Record<string, unknown>) => Record<string, unknown>)[] = []

export function migrate(raw: unknown): Save {
  const base = emptySave()
  if (typeof raw !== 'object' || raw === null) return base
  let data = raw as Record<string, unknown>
  for (let v = Number(data['version'] ?? 1); v < SAVE_VERSION; v++) data = upgrades[v - 1]!(data)
  const s = data as Partial<Save>
  return { ...base, ...s, version: SAVE_VERSION, settings: { ...base.settings, ...s.settings } }
}

export function applyLog(cards: Save['cards'], log: readonly LogEntry[], now: number): Save['cards'] {
  const next = { ...cards }
  for (const e of log) next[e.concept] = review(next[e.concept], e.correct, now)
  return next
}

const DB = 'lgtm'
const STORE = 'save'

const open = () =>
  new Promise<IDBDatabase>((done, fail) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => done(r.result)
    r.onerror = () => fail(r.error)
  })

async function run<T>(mode: IDBTransactionMode, use: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((done, fail) => {
      const tx = db.transaction(STORE, mode)
      const r = use(tx.objectStore(STORE))
      tx.oncomplete = () => done(r.result)
      tx.onerror = () => fail(tx.error)
      tx.onabort = () => fail(tx.error)
    })
  } finally {
    db.close()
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
export function importSave(text: string): Save | null {
  try {
    const raw = JSON.parse(text) as { game?: string; levels?: unknown }
    return raw.game === 'lgtm' && typeof raw.levels === 'object' ? migrate(raw) : null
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
export const askPersist = () => void navigator.storage?.persist?.()
