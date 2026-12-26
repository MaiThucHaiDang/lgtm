import type { LogEntry } from './battle'

/** Câu từng hạ bạn. Bắt được ở hai ngày khác nhau thì gỡ khỏi bảng. */
export interface Wanted { misses: number; caught: number; at: number }
export type WantedList = Readonly<Record<string, Wanted>>

/** Để qua đêm rồi mới gặp lại: đúng ngay sau khi vừa đọc lời giải thì chưa phải là nhớ. */
const REST = 20 * 3_600_000
const CATCHES = 2
const MAX = 40

/** Bắt đủ rồi. Vẫn giữ lại dấu vết, chứ xoá hẳn thì bản lưu cũ ở máy khác gộp vào là nó sống lại. */
export const isGone = (w: Wanted) => w.caught >= CATCHES
export const isReady = (w: Wanted, now: number) => !isGone(w) && now - w.at >= REST

/** Câu đã nghỉ đủ, sai nhiều đứng trước. */
export const readyIds = (list: WantedList, now: number) => Object.entries(list).filter(([, w]) => isReady(w, now)).sort((a, b) => b[1].misses - a[1].misses).map(([id]) => id)

/** Ghi lại sau một trận. Trả về danh sách mới và những câu vừa bắt được. */
export function settle(list: WantedList, log: readonly LogEntry[], now: number): { list: WantedList; caught: string[] } {
  const next: Record<string, Wanted> = { ...list }
  const caught: string[] = []
  // Trong một trận, một câu có thể được hỏi lại; lần trả lời đầu tiên mới nói thật là còn nhớ hay không.
  const seen = new Set<string>()
  for (const e of log) {
    if (seen.has(e.questionId)) continue
    seen.add(e.questionId)
    const old = next[e.questionId]
    if (!e.correct) next[e.questionId] = { misses: (old?.misses ?? 0) + 1, caught: 0, at: now }
    else if (old && isReady(old, now)) {
      caught.push(e.questionId)
      next[e.questionId] = { ...old, caught: old.caught + 1, at: now }
    }
  }
  const all = Object.entries(next).sort((a, b) => b[1].at - a[1].at)
  const keep = [all.filter(([, w]) => !isGone(w)), all.filter(([, w]) => isGone(w))].flatMap((l) => l.slice(0, MAX))
  return { list: Object.fromEntries(keep), caught }
}
