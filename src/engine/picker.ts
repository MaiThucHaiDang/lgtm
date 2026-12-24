import type { Question } from '../content/schema'
import type { Rng } from './rng'

/** Câu đã xáo sẵn để hiện lên màn hình. Xáo ở engine nên cùng seed luôn ra cùng một trận. */
export interface Presented {
  q: Question
  options: string[]
  items: string[]
  parts: { what: string[]; why: string[]; test: string[] } | null
}

const isNumber = (s: string) => /^\d+$/.test(s)

export function present(q: Question, rng: Rng): Presented {
  const out: Presented = { q, options: [], items: [], parts: null }
  switch (q.kind) {
    case 'parry':
    case 'trace':
      // Mã trạng thái và con số xếp tăng dần: vị trí cố định giúp phản xạ, mà vẫn không lộ đáp án.
      out.options = q.options.every(isNumber) ? [...q.options].sort((a, b) => +a - +b) : rng.shuffle(q.options)
      break
    case 'forge':
      out.options = rng.shuffle(q.tokens)
      break
    case 'order': {
      const ids = q.items.map((i) => i.id)
      const valid = (xs: string[]) => q.validOrders.some((v) => v.every((id, i) => id === xs[i]))
      do out.items = rng.shuffle(ids)
      while (valid(out.items))
      break
    }
    case 'oral': {
      const mix = (p: { ok: string; no: string[] }) => rng.shuffle([p.ok, ...p.no])
      out.parts = { what: mix(q.parts.what), why: mix(q.parts.why), test: mix(q.parts.test) }
      break
    }
    case 'spot':
      break
  }
  return out
}

/** Bộ bài của một pha: câu trả lời sai quay về cuối bộ, hết bài thì xáo lại từ đầu. */
export interface Deck {
  ids: string[]
}

/** Xáo cả bộ, đẩy những câu trận trước đã hỏi xuống cuối, và chen một "kẻ thù cũ" (câu từng làm sai, đã đủ lâu) lên đầu. */
export function newDeck(pool: readonly Question[], rng: Rng, recent: readonly string[] = [], first: readonly string[] = []): Deck {
  const all = rng.shuffle(pool.map((q) => q.id))
  const old = all.find((id) => first.includes(id))
  const ids = all.filter((id) => id !== old)
  return { ids: [...(old ? [old] : []), ...ids.filter((id) => !recent.includes(id)), ...ids.filter((id) => recent.includes(id))] }
}

/** Bộ bài của chương nối: mỗi kiểu câu lên một lần trước đã, để ai cũng được tập đủ kiểu. */
export function variedDeck(pool: readonly Question[], rng: Rng): Deck {
  const all = rng.shuffle(pool)
  const lead = all.filter((q, i) => all.findIndex((x) => x.kind === q.kind) === i)
  return { ids: [...lead, ...all.filter((q) => !lead.includes(q))].map((q) => q.id) }
}

export function draw(deck: Deck, pool: readonly Question[], lastId: string | null, rng: Rng): [Question, Deck] {
  let ids = deck.ids
  if (ids.length === 0) {
    ids = rng.shuffle(pool.map((q) => q.id))
    if (ids.length > 1 && ids[0] === lastId) ids = [...ids.slice(1), ids[0]!]
  }
  const [id, ...rest] = ids
  return [pool.find((q) => q.id === id)!, { ids: rest }]
}
