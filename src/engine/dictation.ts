import { keysOf, lineById, spelled, type ListenLevel } from '../content/english'
import { Rng } from './rng'

// Trận nghe rồi gõ: mỗi ký tự đúng là một đòn vào boss, mỗi ký tự sai dội ngược về người chơi.
export const EARS = 8
/** Gõ sai cùng một chỗ tới lần thứ ba thì chữ đó tự hiện: không ai bị kẹt mãi. */
const TRIES = 3
/** Giây chờ cho mỗi ký tự, tính từ lúc đọc xong. */
const PER_CHAR = 3.2
const REPLAY_FREE = 1

export interface Prompt {
  /** Tên các tiếng thu sẵn, phát lần lượt. */
  clips: string[]
  show: string
  keys: string
  note?: string
  /** Cả câu có chỗ trống «…», và nghĩa của nó. */
  ask?: string
  vi?: string
}
export interface Miss {
  want: string
  got: string
}
export interface Dictation {
  level: ListenLevel
  rng: number
  round: number
  status: 'listening' | 'typing' | 'solved' | 'round' | 'won' | 'lost'
  prompt: Prompt
  /** Bao nhiêu ký tự đã gõ xong. */
  at: number
  tries: number
  /** Ký tự bị hiện hộ, để tô màu khác. */
  given: number[]
  ears: number
  hp: number
  maxHp: number
  combo: number
  maxCombo: number
  replays: number
  timeLeft: number
  timeTotal: number
  untimed: boolean
  typed: number
  right: number
  misses: Miss[]
  /** Câu có chỗ trống đã gõ sai, để nghe lại sau trận. */
  slips: string[]
  used: string[]
  elapsed: number
}
export type DictationEvent = { type: 'key'; char: string } | { type: 'heard' } | { type: 'replay' } | { type: 'next' } | { type: 'tick'; dt: number }
export type DictationFx =
  | { type: 'say'; slow: boolean }
  | { type: 'hit'; char: string; combo: number; damage: number }
  | { type: 'back'; char: string; want: string; ears: number }
  | { type: 'given'; char: string }
  | { type: 'solved'; clean: boolean }
  | { type: 'late'; ears: number }
  | { type: 'round-clear'; index: number }
  | { type: 'won' }
  | { type: 'lost' }
export interface DictationStep {
  state: Dictation
  fx: DictationFx[]
}

/** «Beattie» đọc là B, E, A, double T, I, E. */
export function spellClips(text: string): string[] {
  const keys = keysOf(text).toLowerCase()
  const out: string[] = []
  for (let i = 0; i < keys.length; i++) {
    if (keys[i + 1] === keys[i]) out.push('double', keys[i++]!)
    else out.push(keys[i]!)
  }
  return out
}

function draw(s: Pick<Dictation, 'level' | 'round' | 'used'>, rng: Rng): Prompt {
  const { from } = s.level.rounds[s.round]!
  if (from.kind === 'lines') {
    const fresh = from.ids.filter((id) => !s.used.includes(id))
    const l = lineById.get(rng.pick(fresh.length ? fresh : from.ids))!
    const { show, note, ask, vi } = l
    return { clips: [l.id], show, keys: keysOf(show), ...(note && { note }), ...(ask && { ask }), ...(vi && { vi }) }
  }
  if (from.pool.startsWith('@')) {
    const isCode = (x: string) => /\d/.test(x)
    const all = spelled.filter((x) => from.pool === '@all' || isCode(x) === (from.pool === '@codes'))
    const fresh = all.filter((x) => !s.used.includes(x))
    const show = rng.pick(fresh.length ? fresh : all)
    return { clips: spellClips(show), show, keys: keysOf(show) }
  }
  const n = from.size[0] + rng.int(from.size[1] - from.size[0] + 1)
  let keys = ''
  // Không lặp hai ký tự liền nhau, để khỏi lẫn với «double».
  while (keys.length < n) {
    const c = from.pool[rng.int(from.pool.length)]!
    if (c !== keys.at(-1)) keys += c
  }
  return { clips: [...keys.toLowerCase()], show: keys, keys }
}

function ask(s: Dictation): DictationStep {
  const rng = new Rng(s.rng)
  const prompt = draw(s, rng)
  const time = prompt.keys.length * PER_CHAR + 2
  return {
    state: { ...s, rng: rng.state, prompt, at: 0, tries: 0, given: [], replays: 0, status: 'listening', timeLeft: time, timeTotal: time, used: [...s.used, prompt.clips.length === 1 ? prompt.clips[0]! : prompt.show].slice(-60) },
    fx: [{ type: 'say', slow: false }],
  }
}

export function startDictation(level: ListenLevel, seed: number, untimed: boolean): Dictation {
  const hp = level.rounds[0]!.chars
  const base: Dictation = {
    level, rng: seed, round: 0, status: 'round', prompt: { clips: [], show: '', keys: '' }, at: 0, tries: 0, given: [], ears: EARS, hp, maxHp: hp,
    combo: 0, maxCombo: 0, replays: 0, timeLeft: 0, timeTotal: 1, untimed, typed: 0, right: 0, misses: [], slips: [], used: [], elapsed: 0,
  }
  return base
}

const hurt = (s: Dictation, fx: DictationFx[]): DictationStep => {
  const ears = s.ears - 1
  return ears > 0 ? { state: { ...s, ears, combo: 0 }, fx } : { state: { ...s, ears: 0, combo: 0, status: 'lost' }, fx: [...fx, { type: 'lost' }] }
}

function press(s: Dictation, raw: string): DictationStep {
  const char = raw.toUpperCase()
  if (!/^[A-Z0-9]$/.test(char)) return { state: s, fx: [] }
  const want = s.prompt.keys[s.at]!
  if (char === want) {
    const combo = s.combo + 1
    // Combo từ 10 trở lên thì mỗi chữ mạnh gấp đôi.
    const damage = combo >= 10 ? 2 : 1
    const state = { ...s, at: s.at + 1, tries: 0, combo, maxCombo: Math.max(s.maxCombo, combo), hp: Math.max(0, s.hp - damage), typed: s.typed + 1, right: s.right + 1 }
    return settle(state, [{ type: 'hit', char, combo, damage }])
  }
  const id = s.prompt.clips[0]!
  const missed = { ...s, slips: s.prompt.ask && !s.slips.includes(id) ? [...s.slips, id] : s.slips, tries: s.tries + 1, typed: s.typed + 1, misses: [...s.misses, { want, got: char }] }
  const back: DictationFx = { type: 'back', char, want, ears: s.ears - 1 }
  const step = hurt(missed, [back])
  if (step.state.status === 'lost' || missed.tries < TRIES) return step
  return settle({ ...step.state, at: s.at + 1, tries: 0, given: [...s.given, s.at] }, [...step.fx, { type: 'given', char: want }])
}

/** Gõ hết câu, hoặc boss cạn máu giữa câu, thì chuyển trạng thái. */
function settle(s: Dictation, fx: DictationFx[]): DictationStep {
  if (s.at < s.prompt.keys.length) return { state: { ...s, status: 'typing' }, fx }
  return { state: { ...s, status: 'solved' }, fx: [...fx, { type: 'solved', clean: s.given.length === 0 && s.tries === 0 }] }
}

export function stepDictation(s: Dictation, e: DictationEvent): DictationStep {
  const ignore: DictationStep = { state: s, fx: [] }
  const live = s.status === 'listening' || s.status === 'typing'
  switch (e.type) {
    case 'key':
      return live ? press(s, e.char) : ignore
    case 'heard':
      return s.status === 'listening' ? { state: { ...s, status: 'typing' }, fx: [] } : ignore
    case 'replay':
      if (!live) return ignore
      // Lần nghe lại đầu tiên miễn phí. Từ lần hai thì đọc chậm hơn, đổi lại mất combo.
      return { state: { ...s, status: 'listening', replays: s.replays + 1, combo: s.replays >= REPLAY_FREE ? 0 : s.combo }, fx: [{ type: 'say', slow: s.replays >= REPLAY_FREE }] }
    case 'next':
      if (s.status === 'round') return ask(s)
      if (s.status !== 'solved') return ignore
      if (s.hp > 0) return ask(s)
      if (s.round + 1 >= s.level.rounds.length) return { state: { ...s, status: 'won' }, fx: [{ type: 'round-clear', index: s.round }, { type: 'won' }] }
      {
        const hp = s.level.rounds[s.round + 1]!.chars
        return { state: { ...s, round: s.round + 1, status: 'round', hp, maxHp: hp, ears: Math.min(EARS, s.ears + 2) }, fx: [{ type: 'round-clear', index: s.round }] }
      }
    case 'tick': {
      const state = { ...s, elapsed: s.elapsed + e.dt }
      if (s.status !== 'typing' || s.untimed) return { state, fx: [] }
      state.timeLeft = s.timeLeft - e.dt
      if (state.timeLeft > 0) return { state, fx: [] }
      // Hết giờ: trúng một đòn, đồng hồ chạy lại, câu vẫn còn đó.
      return hurt({ ...state, timeLeft: s.timeTotal }, [{ type: 'late', ears: s.ears - 1 }])
    }
  }
}

/** Sao: thắng là 1, chính xác từ 85% là 2, từ 95% là 3. */
export const dictationStars = (s: Dictation) => {
  const rate = s.right / Math.max(1, s.typed)
  return rate >= 0.95 ? 3 : rate >= 0.85 ? 2 : 1
}

/** Những cặp nhầm nhiều nhất, để ôn lại bằng tai ngay sau trận. */
export function worstPairs(misses: readonly Miss[], count = 3): { want: string; got: string; times: number }[] {
  const seen = new Map<string, number>()
  for (const m of misses) seen.set(m.want + m.got, (seen.get(m.want + m.got) ?? 0) + 1)
  return [...seen].sort((a, b) => b[1] - a[1]).slice(0, count).map(([k, times]) => ({ want: k[0]!, got: k[1]!, times }))
}
