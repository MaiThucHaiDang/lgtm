import type { Level, Question } from '../content/schema'
import type { Trick } from '../content/tricks'
import type { Tally } from './economy'
import { judge, type Answer } from './judges'
import { counterFor, type Counter } from './counter'
import { overdriveDone, pickChunk, startOverdrive, typeChar, type Overdrive } from './overdrive'
import { draw, newDeck, present, variedDeck, type Deck, type Presented } from './picker'
import { answerTime, words } from './reading'
import { Rng } from './rng'
import { slipTime, stampTrick, type Slip } from './stamp'

export const MAX_HEARTS = 5
export const MINIONS_PER_BATTLE = 3
const HIT = 10
const CRIT = 15
const OVERDRIVE_DAMAGE = 20
const CRIT_WINDOW = 0.5 // trả lời khi còn ít nhất nửa thời gian
const BANNER_SECONDS = 1.7
const COUNTER_SECONDS = 14
const COUNTER_DAMAGE = 5
const COUNTER_METER = 15
export const COUNTERS_PER_BATTLE = 3
const COFFEE_SECONDS = 12
const REVIVE_HEARTS = 2
export const TRICK_CARDS = 5
const TRICK_SECONDS = 9
const TRICK_DAMAGE = 3
const TRICK_PERFECT = 5
const STAMP_DAMAGE = 2
const STAMP_PERFECT = 2

/** Di vật đang mang và đồ dùng trong túi. Lời tả nằm ở `content/shop.ts`. */
export type RelicId = 'idempotency-key' | 'red-green' | 'commit' | 'abort' | 'submit-lock' | 'recheck'
export type ItemId = 'linter' | 'coffee' | 'rollback'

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
  /** Câu từng làm sai đã đủ lâu: chen lên đầu, mỗi đợt một câu. */
  first?: readonly string[]
  hearts?: number
  /** Leo tháp: mang tim và Overdrive của tầng trước sang. */
  carry?: { hearts: number; meter: number }
  relics?: readonly RelicId[]
  items?: readonly ItemId[]
  /** Cứ mấy câu chọn đúng thì boss cãi một lần. */
  counterEvery?: number
  /** Di vật COMMIT: thua thì vào lại từ pha đang dở. */
  startPhase?: number
  /** Chiêu riêng của boss, tung ở đầu pha 2. */
  trick?: Trick
  /** Pha cuối mở đầu bằng một chồng phiếu Tự Tin nộp, chờ đóng dấu. */
  stamps?: boolean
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

export type Status = 'banner' | 'asking' | 'resolved' | 'counter' | 'trick' | 'overdrive' | 'won' | 'lost'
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
  maxHearts: number
  first: readonly string[]
  relics: readonly RelicId[]
  items: readonly ItemId[]
  /** Câu đã sai trong trận này. */
  missed: readonly string[]
  /** Vừa sai một câu có mất tim, để Khoá Nút Gửi đỡ cho câu sai ngay sau đó. */
  locked: boolean
  aborted: boolean
  /** Pha gần nhất đã dùng "Để em kiểm lại". */
  rechecked: number
  counterEvery: number
  counterStreak: number
  countersUsed: number
  /** Chiêu còn để dành; null là không có hoặc đã tung. */
  trick: Trick | null
  stamps: boolean
  volley: { trick: Trick; slips?: Slip[]; cards: Trick['cards']; at: number; picked: (number | null)[]; timeLeft: number; timeTotal: number; pause: number } | null
  counter: (Counter & { timeLeft: number; timeTotal: number; picked: string | null; done: boolean; auto: number }) | null
}

export type BattleEvent =
  | { type: 'tick'; dt: number }
  | { type: 'answer'; answer: Answer }
  | { type: 'hint'; level: 1 | 2 | 3 }
  | { type: 'next' }
  | { type: 'overdrive' }
  | { type: 'counter'; pick: string }
  | { type: 'item'; id: ItemId }
  | { type: 'abort' }
  | { type: 'throw'; bin: number }
  | { type: 'od-pick'; index: number }
  | { type: 'od-type'; char: string }

/** Điều vừa xảy ra, để đấu trường và âm thanh diễn lại. Không ai phải tự tính. */
export type BattleFx =
  | { type: 'banner'; stage: 'minions' | 'boss'; index: number }
  | { type: 'ask'; question: Presented; time: number }
  | { type: 'hit'; damage: number; crit: boolean; combo: number; target: 'minion' | 'boss'; answer: Answer }
  | { type: 'hurt'; hearts: number; timedOut: boolean; answer: Answer | null }
  | { type: 'meter-full' }
  | { type: 'trick' }
  | { type: 'thrown'; ok: boolean; index: number }
  | { type: 'trick-end'; right: number; damage: number }
  | { type: 'counter' }
  | { type: 'counter-end'; success: boolean; damage: number }
  | { type: 'item'; id: ItemId }
  | { type: 'revive'; hearts: number }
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
    hearts: options.carry?.hearts ?? options.hearts ?? MAX_HEARTS,
    combo: 0,
    maxCombo: 0,
    meter: options.carry?.meter ?? 0,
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
    tally: { hearts: options.hearts ?? MAX_HEARTS, correct: 0, answered: 0, solutionsSeen: 0, maxCombo: 0, crits: 0, items: 0 },
    elapsed: 0,
    log: [],
    maxHearts: options.hearts ?? MAX_HEARTS,
    first: options.first ?? [],
    relics: options.relics ?? [],
    items: options.items ?? [],
    missed: [],
    locked: false,
    aborted: false,
    rechecked: -1,
    counterEvery: options.counterEvery ?? 3,
    counterStreak: 0,
    countersUsed: 0,
    counter: null,
    trick: options.gentle ? null : (options.trick ?? null),
    stamps: !options.gentle && (options.stamps ?? false),
    volley: null,
  }
  return options.gentle ? enter(base, 'boss', options.from ?? 0) : enter(base, options.startAt ?? 'minions', options.startAt === 'boss' ? Math.min(options.startPhase ?? 0, level.phases.length - 1) : 0)
}

/** Mở đầu một đợt: lính, hoặc một pha của boss. */
function enter(s: BattleState, stage: BattleState['stage'], index: number): Step {
  const rng = new Rng(s.rng)
  const hp = stage === 'minions' ? MINIONS_PER_BATTLE * HIT : s.level.phases[index]!.hp * HIT
  const pool = poolOf(s.level, stage, index)
  const scripted = s.gentle && s.level.school[index]?.ask === undefined
  const deck = scripted ? { ids: pool.map((q) => q.id) } : s.gentle ? variedDeck(pool, rng) : newDeck(pool, rng, s.recent, s.first)
  return {
    state: {
      ...s, stage, index, hp, maxHp: hp, deck, rng: rng.state,
      status: 'banner', bannerLeft: BANNER_SECONDS, current: null, resolution: null, overdrive: null, counter: null,
    },
    fx: [{ type: 'banner', stage, index }],
  }
}

/** Hết lời dẫn của pha: boss tung chiêu nếu còn, không thì hỏi câu đầu. */
function begin(s: BattleState): Step {
  if (s.stamps && s.index > 0 && isFinalPhase(s)) {
    const rng = new Rng(s.rng)
    const pile = stampTrick(s.level, new Set(s.log.map((e) => e.questionId)), rng)
    if (!pile) return ask({ ...s, stamps: false })
    const time = slipTime(pile.slips[0]!) * s.timeScale
    // Câu đã lên phiếu thì lời giải đã hiện: cất xuống cuối bộ, đừng hỏi lại ngay.
    const shown = new Set(pile.slips.map((x) => x.q.id))
    const deck = { ids: [...s.deck.ids.filter((id) => !shown.has(id)), ...s.deck.ids.filter((id) => shown.has(id))] }
    return {
      state: { ...s, deck, rng: rng.state, status: 'trick', stamps: false, volley: { ...pile, cards: pile.trick.cards, at: 0, picked: [], timeLeft: time, timeTotal: time, pause: 0 } },
      fx: [{ type: 'trick' }],
    }
  }
  if (!s.trick || s.stage !== 'boss' || s.index !== 1) return ask(s)
  const rng = new Rng(s.rng)
  const time = TRICK_SECONDS * s.timeScale
  return {
    state: { ...s, rng: rng.state, status: 'trick', trick: null, volley: { trick: s.trick, cards: rng.shuffle(s.trick.cards).slice(0, TRICK_CARDS), at: 0, picked: [], timeLeft: time, timeTotal: time, pause: 0 } },
    fx: [{ type: 'trick' }],
  }
}

/** Ném một gói. Đúng thì cộng dồn sát thương, sai hay chậm thì gói đó rơi, không mất tim. */
function toss(s: BattleState, bin: number | null): Step {
  const v = s.volley!
  if (v.picked.length > v.at || v.at >= v.cards.length) return { state: s, fx: [] }
  const ok = v.cards[v.at]!.bin === bin
  // Gói cuối của Cặp Song Sinh hiện câu "khác nhau ở đâu": chừa đủ giờ đọc.
  const closing = v.at === v.cards.length - 1 ? v.trick.apart : undefined
  const read = v.slips || closing ? 1.4 + words(`${v.cards[v.at]!.why} ${closing ?? ''}`.trim()) / 5 : 0.9
  return { state: { ...s, tally: { ...s.tally, packets: (s.tally.packets ?? 0) + (ok ? 1 : 0) }, volley: { ...v, picked: [...v.picked, bin], pause: ok ? read : Infinity } }, fx: [{ type: 'thrown', ok, index: v.at }] }
}

function nextPacket(s: BattleState): Step {
  const v = s.volley!
  if (v.at + 1 < v.cards.length) {
    const time = v.slips ? slipTime(v.slips[v.at + 1]!) * s.timeScale : v.timeTotal
    return { state: { ...s, volley: { ...v, at: v.at + 1, timeLeft: time, timeTotal: time, pause: 0 } }, fx: [] }
  }
  const right = v.picked.filter((p, i) => p === v.cards[i]!.bin).length
  const [each, perfect] = v.slips ? [STAMP_DAMAGE, STAMP_PERFECT] : [TRICK_DAMAGE, TRICK_PERFECT]
  const damage = right * each + (right === v.cards.length ? perfect : 0)
  // Chiêu không kết liễu được boss: đòn cuối phải là một câu trả lời.
  const hp = Math.max(HIT, s.hp - damage)
  const done = ask({ ...s, hp, volley: null })
  return { state: done.state, fx: [{ type: 'trick-end', right, damage: s.hp - hp }, ...done.fx] }
}

function ask(s: BattleState): Step {
  const rng = new Rng(s.rng)
  const [q, deck] = draw(s.deck, poolOf(s.level, s.stage, s.index), s.current?.q.id ?? null, rng)
  const current = present(q, rng)
  const time = answerTime(q, isFinalPhase(s), s.timeScale)
  return {
    state: {
      ...s, deck, current, rng: rng.state, status: 'asking', timeLeft: time, timeTotal: time, hint: 0, resolution: null, counter: null,
    },
    fx: [{ type: 'ask', question: current, time }],
  }
}

/** Đủ số câu chọn đúng thì boss gượng dậy cãi. Chỉ thưởng, không phạt. */
function argue(s: BattleState): Step | null {
  if (s.gentle || s.status !== 'resolved' || s.stage !== 'boss' || s.hp <= 0 || !s.resolution?.correct) return null
  if (s.counterStreak < s.counterEvery || s.countersUsed >= COUNTERS_PER_BATTLE) return null
  const rng = new Rng(s.rng)
  const c = counterFor(s.current!.q, rng)
  if (!c) return null
  const time = COUNTER_SECONDS * s.timeScale
  return {
    state: { ...s, rng: rng.state, status: 'counter', counterStreak: 0, countersUsed: s.countersUsed + 1, counter: { ...c, timeLeft: time, timeTotal: time, picked: null, done: false, auto: 0 } },
    fx: [{ type: 'counter' }],
  }
}

function endCounter(s: BattleState, picked: string | null): Step {
  const c = s.counter!
  const success = picked === c.answer
  const damage = success ? COUNTER_DAMAGE : 0
  const hp = Math.max(0, s.hp - damage)
  const fx: BattleFx[] = [{ type: 'counter-end', success, damage }]
  if (hp === 0 && s.hp > 0) fx.push({ type: 'phase-break', index: s.index })
  return {
    state: { ...s, tally: { ...s.tally, counters: (s.tally.counters ?? 0) + (success ? 1 : 0) }, hp, meter: success ? Math.min(100, s.meter + COUNTER_METER) : s.meter, counter: { ...c, picked, done: true, auto: success ? 2.6 : Infinity } },
    fx,
  }
}

/** Đi tiếp sau khi một câu, một lần cãi, hoặc một cú Overdrive, đã xong. */
function advance(s: BattleState): Step {
  const argument = argue(s)
  if (argument) return argument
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
  const has = (id: RelicId) => !s.gentle && s.relics.includes(id)
  const again = s.missed.includes(q.id)
  const recheck = s.hint === 2 && has('recheck') && s.rechecked !== s.index
  const redGreen = correct && again && !sawSolution && has('red-green')
  const crit = redGreen || (correct && (s.hint < 2 || recheck) && !s.untimed && s.timeLeft >= s.timeTotal * CRIT_WINDOW)
  const damage = !correct || sawSolution ? 0 : crit ? CRIT : HIT
  // Đáp án chép từ lời giải thì không tính là thuộc, nhưng cũng không cắt combo.
  const combo = !correct ? 0 : sawSolution ? s.combo : s.combo + 1
  const maxCombo = Math.max(s.maxCombo, combo)
  const free = !correct && ((again && has('idempotency-key')) || (s.locked && has('submit-lock')))
  const left = correct || s.gentle || free ? s.hearts : s.hearts - 1
  const revived = left === 0 && s.items.includes('rollback')
  const hearts = revived ? REVIVE_HEARTS : left
  const wasFull = s.meter >= 100
  const meter = damage > 0 && !s.gentle ? Math.min(100, s.meter + (crit ? 28 : 20) + (redGreen ? 20 : 0)) : s.meter
  const hp = Math.max(0, s.hp - damage)
  // Câu đúng tự đi tiếp sau khi đủ thời gian đọc lời chốt; câu sai thì luôn chờ người chơi.
  const showsRun = q.kind === 'order' || q.kind === 'trace'
  const auto = correct ? 1.6 + words(q.explain) / 4.5 + (showsRun ? 2.5 : 0) : null

  const state: BattleState = {
    ...s, hearts, combo, maxCombo, meter, hp,
    status: 'resolved',
    missed: correct || again ? s.missed : [...s.missed, q.id],
    locked: !correct && !free,
    rechecked: recheck ? s.index : s.rechecked,
    items: revived ? without(s.items, 'rollback') : s.items,
    counterStreak: s.counterStreak + (correct && !sawSolution && (q.kind === 'parry' || q.kind === 'trace') ? 1 : 0),
    deck: correct ? s.deck : { ids: [...s.deck.ids, q.id] },
    resolution: { ...verdict, timedOut: answer === null, crit, damage, answer, auto, autoTotal: auto ?? 0 },
    tally: {
      ...s.tally, hearts, maxCombo,
      correct: s.tally.correct + (correct ? 1 : 0),
      answered: s.tally.answered + 1,
      solutionsSeen: s.tally.solutionsSeen + (sawSolution ? 1 : 0),
      crits: s.tally.crits + (crit ? 1 : 0),
      items: (s.tally.items ?? 0) + (revived ? 1 : 0),
    },
    log: [...s.log, { questionId: q.id, concept: q.needs[0]!, correct: correct && !sawSolution, hint: s.hint }],
  }
  const fx: BattleFx[] = correct
    ? [{ type: 'hit', damage, crit, combo, target: s.stage === 'boss' ? 'boss' : 'minion', answer: answer! }]
    : [{ type: 'hurt', hearts, timedOut: answer === null, answer }]
  if (revived) fx.push({ type: 'revive', hearts })
  if (!wasFull && meter >= 100) fx.push({ type: 'meter-full' })
  if (s.stage === 'boss' && s.hp > 0 && hp === 0) fx.push({ type: 'phase-break', index: s.index })
  return { state, fx }
}

const without = (items: readonly ItemId[], id: ItemId) => items.filter((_, i) => i !== items.indexOf(id))

/** Đồ dùng này xài được ngay lúc này không. Rollback tự chạy khi hết tim nên không có nút. */
export function canUse(s: BattleState, id: ItemId): boolean {
  if (s.status !== 'asking' || s.gentle || !s.items.includes(id)) return false
  const q = s.current!.q
  if (id === 'coffee') return !s.untimed
  return id === 'linter' && ((q.kind === 'parry' || q.kind === 'trace') ? s.current!.options.length > 2 : q.kind === 'forge' && s.current!.options.length > q.accepts[0]!.length)
}

function spendItem(s: BattleState, id: ItemId): Step {
  const spent = { ...s, items: without(s.items, id), tally: { ...s.tally, items: (s.tally.items ?? 0) + 1 } }
  const fx: BattleFx[] = [{ type: 'item', id }]
  if (id === 'coffee') {
    const timeLeft = s.timeLeft + COFFEE_SECONDS
    return { state: { ...spent, timeLeft, timeTotal: Math.max(s.timeTotal, timeLeft) }, fx }
  }
  const { q, options } = s.current!
  const rng = new Rng(s.rng)
  const bad = q.kind === 'forge' ? options.filter((t) => !q.accepts.some((a) => a.includes(t))) : q.kind === 'parry' || q.kind === 'trace' ? options.filter((o) => o !== q.answer) : []
  if (bad.length === 0) return { state: s, fx: [] }
  const gone = rng.pick(bad)
  return { state: { ...spent, rng: rng.state, current: { ...s.current!, options: options.filter((o) => o !== gone) } }, fx }
}

export const canAbort = (s: BattleState) => s.status === 'asking' && s.stage === 'boss' && !s.gentle && !s.aborted && s.relics.includes('abort')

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
      return state.bannerLeft <= 0 ? begin(state) : { state, fx: [] }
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
    case 'trick': {
      const v = s.volley!
      if (v.picked.length > v.at) {
        const pause = v.pause - dt
        return pause <= 0 && !s.untimed ? nextPacket(state) : { state: { ...state, volley: { ...v, pause } }, fx: [] }
      }
      if (s.untimed) return { state, fx: [] }
      const timeLeft = Math.max(0, v.timeLeft - dt)
      state.volley = { ...v, timeLeft }
      return timeLeft === 0 ? toss(state, null) : { state, fx: [] }
    }
    case 'counter': {
      const c = s.counter!
      if (c.done) {
        const auto = c.auto - dt
        return auto <= 0 && !s.untimed ? advance(state) : { state: { ...state, counter: { ...c, auto } }, fx: [] }
      }
      if (s.untimed) return { state, fx: [] }
      const timeLeft = Math.max(0, c.timeLeft - dt)
      state.counter = { ...c, timeLeft }
      return timeLeft === 0 ? endCounter(state, null) : { state, fx: [] }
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
      if (s.status === 'banner') return begin(s)
      if (s.status === 'trick') return s.volley!.picked.length > s.volley!.at ? nextPacket(s) : ignore
      return s.status === 'resolved' || (s.status === 'counter' && s.counter!.done) ? advance(s) : ignore
    case 'throw':
      return s.status === 'trick' ? toss(s, e.bin) : ignore
    case 'counter':
      return s.status === 'counter' && !s.counter!.done ? endCounter(s, e.pick) : ignore
    case 'item':
      return canUse(s, e.id) ? spendItem(s, e.id) : ignore
    case 'abort':
      return canAbort(s) ? ask({ ...s, aborted: true, deck: { ids: [...s.deck.ids, s.current!.q.id] } }) : ignore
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
