import type { Level, Question } from '../content/schema'
import type { Tally } from './economy'
import { judge, type Answer } from './judges'
import { overdriveDone, pickChunk, startOverdrive, typeChar, type Overdrive } from './overdrive'
import { draw, newDeck, present, variedDeck, type Deck, type Presented } from './picker'
import { answerTime, words } from './reading'
import { Rng } from './rng'

export const MAX_HEARTS = 5
export const MINIONS_PER_BATTLE = 3
const HIT = 10
const CRIT = 15
const OVERDRIVE_DAMAGE = 20
const CRIT_WINDOW = 0.5 // trả lời khi còn ít nhất nửa thời gian
const BANNER_SECONDS = 2.4

export interface BattleOptions {
  seed: number
  /** Thua thì vào lại boss ngay, không phải đánh lại lính. */
  startAt?: 'minions' | 'boss'
  /** Lớn hơn 1 khi người chơi đã thua boss này nhiều lần. */
  timeScale?: number
  untimed?: boolean
  /** Đang học: không tính giờ, không mất tim, không Overdrive, câu hỏi đi đúng thứ tự đã soạn. */
  gentle?: boolean
  /** Câu đã gặp ở trận trước: để cuối bộ bài, bốc câu lạ trước. */
  recent?: readonly string[]
  /** Bắt đầu từ chương nào, khi học dở hôm trước. */
  from?: number
}

export interface Resolution {
  correct: boolean
  timedOut: boolean
  crit: boolean
  damage: number
  answer: Answer | null
  /** Lời giải thích cho đáp án sai vừa chọn. */
  why: string | null
  /** Giây còn lại trước khi tự đi tiếp; null là chờ người chơi chạm. */
  auto: number | null
  autoTotal: number
}

export type Status = 'banner' | 'asking' | 'resolved' | 'overdrive' | 'won' | 'lost'
export type HintLevel = 0 | 1 | 2 | 3

export interface LogEntry {
  questionId: string
  concept: string
  correct: boolean
  hint: HintLevel
}

export interface BattleState {
  level: Level
  rng: number
  timeScale: number
  untimed: boolean
  gentle: boolean
  recent: readonly string[]
  status: Status
  stage: 'minions' | 'boss'
  /** Lính thứ mấy (từ 0), hoặc pha thứ mấy của boss (từ 0). */
  index: number
  bannerLeft: number
  hearts: number
  combo: number
  maxCombo: number
  meter: number // Overdrive, 0..100
  hp: number
  maxHp: number
  deck: Deck
  current: Presented | null
  timeLeft: number
  timeTotal: number
  hint: HintLevel
  resolution: Resolution | null
  overdrive: Overdrive | null
  overdrivesUsed: number
  tally: Tally
  elapsed: number
  log: LogEntry[]
}

export type BattleEvent =
  | { type: 'tick'; dt: number }
  | { type: 'answer'; answer: Answer }
  | { type: 'hint'; level: 1 | 2 | 3 }
  | { type: 'next' }
  | { type: 'overdrive' }
  | { type: 'od-pick'; index: number }
  | { type: 'od-type'; char: string }

/** Điều vừa xảy ra, để đấu trường và âm thanh diễn lại. Không ai phải tự tính. */
export type BattleFx =
  | { type: 'banner'; stage: 'minions' | 'boss'; index: number }
  | { type: 'ask'; question: Presented; time: number }
  | { type: 'hit'; damage: number; crit: boolean; combo: number; target: 'minion' | 'boss'; answer: Answer }
  | { type: 'hurt'; hearts: number; timedOut: boolean; answer: Answer | null }
  | { type: 'meter-full' }
  | { type: 'overdrive-start' }
  | { type: 'overdrive-key'; hit: boolean }
  | { type: 'overdrive-end'; success: boolean; damage: number }
  | { type: 'phase-break'; index: number }
  | { type: 'boss-down' }
  | { type: 'defeat' }

export interface Step {
  state: BattleState
  fx: BattleFx[]
}

const poolOf = (level: Level, stage: BattleState['stage'], index: number): Question[] =>
  stage === 'minions' ? level.minions : level.phases[index]!.pool

const isFinalPhase = (s: BattleState) => s.stage === 'boss' && s.index === s.level.phases.length - 1

export function createBattle(level: Level, options: BattleOptions): Step {
  const base: BattleState = {
    level,
    rng: options.seed,
    timeScale: options.timeScale ?? 1,
    untimed: options.untimed || options.gentle || false,
    gentle: options.gentle ?? false,
    recent: options.recent ?? [],
    status: 'banner',
    stage: 'minions',
    index: 0,
    bannerLeft: 0,
    hearts: MAX_HEARTS,
    combo: 0,
    maxCombo: 0,
    meter: 0,
    hp: 0,
    maxHp: 0,
    deck: { ids: [] },
    current: null,
    timeLeft: 0,
    timeTotal: 0,
    hint: 0,
    resolution: null,
    overdrive: null,
    overdrivesUsed: 0,
    tally: { hearts: MAX_HEARTS, correct: 0, answered: 0, solutionsSeen: 0, maxCombo: 0, crits: 0 },
    elapsed: 0,
    log: [],
  }
  return options.gentle ? enter(base, 'boss', options.from ?? 0) : enter(base, options.startAt ?? 'minions', 0)
}

/** Mở đầu một đợt: lính, hoặc một pha của boss. */
function enter(s: BattleState, stage: BattleState['stage'], index: number): Step {
  const rng = new Rng(s.rng)
  const hp = stage === 'minions' ? MINIONS_PER_BATTLE * HIT : s.level.phases[index]!.hp * HIT
  const pool = poolOf(s.level, stage, index)
  const scripted = s.gentle && s.level.school[index]?.ask === undefined
  const deck = scripted ? { ids: pool.map((q) => q.id) } : s.gentle ? variedDeck(pool, rng) : newDeck(pool, rng, s.recent)
  return {
    state: {
      ...s, stage, index, hp, maxHp: hp, deck, rng: rng.state,
      status: 'banner', bannerLeft: BANNER_SECONDS, current: null, resolution: null, overdrive: null,
    },
    fx: [{ type: 'banner', stage, index }],
  }
}

function ask(s: BattleState): Step {
  const rng = new Rng(s.rng)
  const [q, deck] = draw(s.deck, poolOf(s.level, s.stage, s.index), s.current?.q.id ?? null, rng)
  const current = present(q, rng)
  const time = answerTime(q, isFinalPhase(s), s.timeScale)
  return {
    state: {
      ...s, deck, current, rng: rng.state, status: 'asking', timeLeft: time, timeTotal: time, hint: 0, resolution: null,
    },
    fx: [{ type: 'ask', question: current, time }],
  }
}

/** Đi tiếp sau khi một câu, hoặc một cú Overdrive, đã xong. */
function advance(s: BattleState): Step {
  if (s.hearts <= 0) return { state: { ...s, status: 'lost' }, fx: [{ type: 'defeat' }] }
  if (s.stage === 'minions') {
    if (s.index + 1 < MINIONS_PER_BATTLE) return ask({ ...s, index: s.index + 1 })
    return enter(s, 'boss', 0)
  }
  if (s.hp > 0) return ask(s)
  const next = s.index + 1
  if (next < s.level.phases.length) return enter(s, 'boss', next)
  return { state: { ...s, status: 'won', current: null, resolution: null, overdrive: null }, fx: [{ type: 'boss-down' }] }
}

function resolve(s: BattleState, answer: Answer | null): Step {
  const { q } = s.current!
  const verdict = answer ? judge(q, answer) : { correct: false, why: null }
  const { correct } = verdict
  const sawSolution = s.hint === 3
  const crit = correct && s.hint < 2 && !s.untimed && s.timeLeft >= s.timeTotal * CRIT_WINDOW
  const damage = !correct || sawSolution ? 0 : crit ? CRIT : HIT
  // Đáp án chép từ lời giải thì không tính là thuộc, nhưng cũng không cắt combo.
  const combo = !correct ? 0 : sawSolution ? s.combo : s.combo + 1
  const maxCombo = Math.max(s.maxCombo, combo)
  const hearts = correct || s.gentle ? s.hearts : s.hearts - 1
  const wasFull = s.meter >= 100
  const meter = damage > 0 && !s.gentle ? Math.min(100, s.meter + (crit ? 28 : 20)) : s.meter
  const hp = Math.max(0, s.hp - damage)
  // Câu đúng tự đi tiếp sau khi đủ thời gian đọc lời chốt; câu sai thì luôn chờ người chơi.
  const showsRun = q.kind === 'order' || q.kind === 'trace'
  const auto = correct ? 1.6 + words(q.explain) / 4.5 + (showsRun ? 2.5 : 0) : null

  const state: BattleState = {
    ...s, hearts, combo, maxCombo, meter, hp,
    status: 'resolved',
    deck: correct ? s.deck : { ids: [...s.deck.ids, q.id] },
    resolution: { ...verdict, timedOut: answer === null, crit, damage, answer, auto, autoTotal: auto ?? 0 },
    tally: {
      hearts, maxCombo,
      correct: s.tally.correct + (correct ? 1 : 0),
      answered: s.tally.answered + 1,
      solutionsSeen: s.tally.solutionsSeen + (sawSolution ? 1 : 0),
      crits: s.tally.crits + (crit ? 1 : 0),
    },
    log: [...s.log, { questionId: q.id, concept: q.needs[0]!, correct: correct && !sawSolution, hint: s.hint }],
  }
  const fx: BattleFx[] = correct
    ? [{ type: 'hit', damage, crit, combo, target: s.stage === 'boss' ? 'boss' : 'minion', answer: answer! }]
    : [{ type: 'hurt', hearts, timedOut: answer === null, answer }]
  if (!wasFull && meter >= 100) fx.push({ type: 'meter-full' })
  if (s.stage === 'boss' && s.hp > 0 && hp === 0) fx.push({ type: 'phase-break', index: s.index })
  return { state, fx }
}

export const canOverdrive = (s: BattleState) => s.status === 'asking' && s.stage === 'boss' && s.meter >= 100

function finishOverdrive(s: BattleState, success: boolean): Step {
  const damage = success ? OVERDRIVE_DAMAGE : 0
  const hp = Math.max(0, s.hp - damage)
  const state: BattleState = { ...s, hp, meter: 0, overdrive: null, status: 'asking', overdrivesUsed: s.overdrivesUsed + 1 }
  const fx: BattleFx[] = [{ type: 'overdrive-end', success, damage }]
  if (hp > 0) return { state, fx }
  const next = advance(state)
  return { state: next.state, fx: [...fx, { type: 'phase-break', index: s.index }, ...next.fx] }
}

function tick(s: BattleState, dt: number): Step {
  const state = { ...s, elapsed: s.elapsed + dt }
  switch (s.status) {
    case 'banner':
      state.bannerLeft -= dt
      return state.bannerLeft <= 0 ? ask(state) : { state, fx: [] }
    case 'asking':
      if (s.untimed) return { state, fx: [] }
      state.timeLeft = Math.max(0, s.timeLeft - dt)
      return state.timeLeft === 0 ? resolve(state, null) : { state, fx: [] }
    case 'resolved': {
      const r = s.resolution!
      if (r.auto === null || s.untimed) return { state, fx: [] }
      const auto = r.auto - dt
      state.resolution = { ...r, auto }
      return auto <= 0 ? advance(state) : { state, fx: [] }
    }
    case 'overdrive': {
      const od = { ...s.overdrive!, timeLeft: s.overdrive!.timeLeft - dt }
      return od.timeLeft <= 0 ? finishOverdrive(state, false) : { state: { ...state, overdrive: od }, fx: [] }
    }
    case 'won':
    case 'lost':
      return { state: s, fx: [] }
  }
}

function overdriveInput(s: BattleState, result: { od: Overdrive; hit: boolean }): Step {
  const state = { ...s, overdrive: result.od }
  if (overdriveDone(result.od)) return finishOverdrive(state, true)
  if (result.od.timeLeft <= 0) return finishOverdrive(state, false)
  return { state, fx: [{ type: 'overdrive-key', hit: result.hit }] }
}

/** Máy trạng thái của trận: (state, event) → state mới. Sự kiện không hợp lúc thì bị bỏ qua. */
export function step(s: BattleState, e: BattleEvent): Step {
  const ignore: Step = { state: s, fx: [] }
  switch (e.type) {
    case 'tick':
      return tick(s, e.dt)
    case 'answer':
      return s.status === 'asking' ? resolve(s, e.answer) : ignore
    case 'hint':
      return s.status === 'asking' ? { state: { ...s, hint: Math.max(s.hint, e.level) as HintLevel }, fx: [] } : ignore
    case 'next':
      if (s.status === 'banner') return ask(s)
      return s.status === 'resolved' ? advance(s) : ignore
    case 'overdrive': {
      if (!canOverdrive(s)) return ignore
      const rng = new Rng(s.rng)
      const line = s.level.overdrive[s.overdrivesUsed % s.level.overdrive.length]!
      return {
        state: { ...s, status: 'overdrive', overdrive: startOverdrive(line, rng), rng: rng.state },
        fx: [{ type: 'overdrive-start' }],
      }
    }
    case 'od-pick':
      return s.status === 'overdrive' ? overdriveInput(s, pickChunk(s.overdrive!, e.index)) : ignore
    case 'od-type':
      return s.status === 'overdrive' ? overdriveInput(s, typeChar(s.overdrive!, e.char)) : ignore
  }
}
