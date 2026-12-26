import { describe, expect, test } from 'vitest'
import { catalog } from '../../src/content'
import basics from '../../src/content/basics'
import type { Level } from '../../src/content/schema'
import { canOverdrive, createBattle, step, type BattleEvent, type BattleFx, type BattleOptions, type BattleState, type RelicId } from '../../src/engine/battle'
import { solution, type Answer } from '../../src/engine/judges'
import { stars, winCoins, type Tally } from '../../src/engine/economy'
import { lessonLevel } from '../../src/engine/lesson'
import { counterFor } from '../../src/engine/counter'
import { Rng } from '../../src/engine/rng'
import { overdriveDone, pickChunk, startOverdrive, typeChar } from '../../src/engine/overdrive'
import { review } from '../../src/engine/srs'

const levels = await Promise.all(catalog.map((c) => c.load()))
const level = levels[0]!

class Player {
  fx: BattleFx[] = []
  state: BattleState
  constructor(level: Level, options: Partial<BattleOptions> = {}) {
    const first = createBattle(level, { seed: 7, ...options })
    this.state = first.state
    this.fx.push(...first.fx)
  }
  send(e: BattleEvent) {
    const r = step(this.state, e)
    this.state = r.state
    this.fx.push(...r.fx)
    return this
  }
  toQuestion() {
    if (this.state.status === 'banner' || this.state.status === 'resolved') this.send({ type: 'next' })
    return this
  }
  right = () => this.send({ type: 'answer', answer: solution(this.state.current!.q) })
  wrong = () => this.send({ type: 'answer', answer: { kind: 'spot', line: -1 } })
}

describe('trận đấu', () => {
  test('mở màn bằng lính, rồi tự hỏi câu đầu khi hết lời dẫn', () => {
    const p = new Player(level)
    expect(p.state).toMatchObject({ status: 'banner', stage: 'minions', hearts: 5 })
    p.send({ type: 'tick', dt: 10 })
    expect(p.state.status).toBe('asking')
  })

  test('đúng nhanh là chí mạng, đúng chậm thì không', () => {
    const fast = new Player(level, { startAt: 'boss' }).toQuestion().right()
    expect(fast.state.resolution).toMatchObject({ correct: true, crit: true, damage: 15 })
    const slow = new Player(level, { startAt: 'boss' }).toQuestion()
    slow.send({ type: 'tick', dt: slow.state.timeTotal * 0.6 }).right()
    expect(slow.state.resolution).toMatchObject({ correct: true, crit: false, damage: 10 })
  })

  test('đúng cũng chờ người chơi đọc xong lời giải rồi mới đi tiếp', () => {
    const p = new Player(level, { startAt: 'boss' }).toQuestion().right().send({ type: 'tick', dt: 999 })
    expect(p.state.status).toBe('resolved')
    expect(p.send({ type: 'next' }).state.status).toBe('asking')
  })

  test('sai: mất tim, mất combo, chờ người chơi chứ không tự đi tiếp', () => {
    const p = new Player(level).toQuestion().right().toQuestion().wrong()
    expect(p.state).toMatchObject({ hearts: 4, combo: 0, maxCombo: 1, status: 'resolved' })
    p.send({ type: 'tick', dt: 999 })
    expect(p.state.status).toBe('resolved')
  })

  test('hết giờ tính như sai', () => {
    const p = new Player(level).toQuestion().send({ type: 'tick', dt: 999 })
    expect(p.state.resolution).toMatchObject({ correct: false, timedOut: true })
    expect(p.state.hearts).toBe(4)
  })

  test('hết giờ mà bài đã làm đủ thì nộp luôn: đúng thì trúng đòn, sai thì có lời giải cho đúng chỗ sai', () => {
    const p = new Player(level, { startAt: 'boss' }).toQuestion()
    p.send({ type: 'draft', answer: solution(p.state.current!.q) }).send({ type: 'tick', dt: 999 })
    expect(p.state).toMatchObject({ hearts: 5, combo: 1, resolution: { correct: true, timedOut: true, crit: false, damage: 10 } })
    // Bản nháp không được dính sang câu sau.
    p.toQuestion().send({ type: 'tick', dt: 999 })
    expect(p.state).toMatchObject({ hearts: 4, resolution: { correct: false, timedOut: true, answer: null } })

    const bad = new Player(level, { startAt: 'boss' }).toQuestion()
    bad.send({ type: 'draft', answer: { kind: 'spot', line: -1 } }).send({ type: 'tick', dt: 999 })
    expect(bad.state).toMatchObject({ hearts: 4, resolution: { correct: false, timedOut: true, answer: { kind: 'spot', line: -1 } } })
  })

  test('gỡ mảnh ra thì bản nháp cũng mất', () => {
    const p = new Player(level).toQuestion()
    p.send({ type: 'draft', answer: solution(p.state.current!.q) }).send({ type: 'draft', answer: null }).send({ type: 'tick', dt: 999 })
    expect(p.state).toMatchObject({ hearts: 4, resolution: { correct: false, answer: null } })
  })

  test('không tính giờ thì không bao giờ hết giờ, và không có chí mạng', () => {
    const p = new Player(level, { untimed: true, startAt: 'boss' }).toQuestion().send({ type: 'tick', dt: 9999 })
    expect(p.state.status).toBe('asking')
    expect(p.right().state.resolution!.crit).toBe(false)
  })

  test('gợi ý mức 2 mất chí mạng, mức 3 không gây sát thương nhưng vẫn giữ combo', () => {
    const two = new Player(level, { startAt: 'boss' }).toQuestion().send({ type: 'hint', level: 2 }).right()
    expect(two.state.resolution).toMatchObject({ crit: false, damage: 10 })
    const three = new Player(level, { startAt: 'boss' }).toQuestion().right().toQuestion().send({ type: 'hint', level: 3 }).right()
    expect(three.state.resolution).toMatchObject({ correct: true, damage: 0 })
    expect(three.state.combo).toBe(1)
    expect(three.state.log.at(-1)).toMatchObject({ correct: false, hint: 3 })
  })

  test('câu sai quay lại trước khi pha kết thúc', () => {
    const p = new Player(level, { startAt: 'boss' }).toQuestion()
    const missed = p.state.current!.q.id
    p.wrong()
    expect(p.state.deck.ids.at(-1)).toBe(missed)
  })

  test('Overdrive: ghép đúng dòng code thì trừ 20 máu, xong quay lại đúng câu đang dở', () => {
    const p = new Player(level, { startAt: 'boss' }).toQuestion()
    p.state = { ...p.state, meter: 100 }
    expect(canOverdrive(p.state)).toBe(true)
    const { hp, current, timeLeft } = p.state
    p.send({ type: 'overdrive' })
    while (p.state.status === 'overdrive') {
      const od = p.state.overdrive!
      p.send({ type: 'od-pick', index: od.chunks.findIndex((c) => !c.used && od.line.startsWith(c.text, od.pos)) })
    }
    expect(p.state).toMatchObject({ hp: hp - 20, meter: 0, status: 'asking', timeLeft })
    expect(p.state.current).toBe(current)
  })

  test('Overdrive: gõ phím cũng xong, và gõ sai thì mất giờ', () => {
    const p = new Player(level, { startAt: 'boss' }).toQuestion()
    p.state = { ...p.state, meter: 100 }
    p.send({ type: 'overdrive' })
    const before = p.state.overdrive!.timeLeft
    p.send({ type: 'od-type', char: '~' })
    expect(p.state.overdrive!.timeLeft).toBeLessThan(before)
    for (const char of p.state.overdrive!.line) p.send({ type: 'od-type', char })
    expect(p.fx).toContainEqual({ type: 'overdrive-end', success: true, damage: 20 })
  })

  test('cùng seed cho cùng một trận', () => {
    const play = () => {
      const p = new Player(level, { seed: 42 })
      const asked: unknown[] = []
      for (let i = 0; i < 40 && p.state.status !== 'won'; i++) {
        p.toQuestion()
        if (p.state.status === 'asking') { asked.push([p.state.current!.q.id, p.state.current!.options, p.state.current!.items]); p.right() }
      }
      return asked
    }
    expect(play()).toEqual(play())
  })
})

/** Đáp án bừa nhưng hợp lệ về hình thức, như người bấm đại. */
function guess(s: BattleState, rng: Rng): Answer {
  const { q, options, items, parts } = s.current!
  switch (q.kind) {
    case 'parry':
    case 'trace': return { kind: q.kind, choice: rng.pick(options) }
    case 'spot': return { kind: 'spot', line: 1 + rng.int(q.code.length) }
    case 'forge': return { kind: 'forge', tokens: rng.shuffle(q.tokens).slice(0, q.accepts[0]!.length) }
    case 'order': return { kind: 'order', ids: rng.shuffle(items) }
    case 'oral': return { kind: 'oral', what: rng.pick(parts!.what), why: rng.pick(parts!.why), test: rng.pick(parts!.test) }
  }
}

/** Đánh hết trận. `pace` là phần thời gian của mỗi câu mà bot dùng. */
function simulate(level: Level, seed: number, skill: 'perfect' | 'random', pace: number): BattleState {
  const p = new Player(level, { seed })
  const rng = new Rng(seed + 1)
  for (let i = 0; i < 500 && p.state.status !== 'won' && p.state.status !== 'lost'; i++) {
    if (p.state.status === 'asking') {
      p.send({ type: 'tick', dt: p.state.timeTotal * pace })
      p.send({ type: 'answer', answer: skill === 'perfect' ? solution(p.state.current!.q) : guess(p.state, rng) })
    } else if (p.state.status === 'counter') {
      const c = p.state.counter!
      if (!c.done) p.send({ type: 'counter', pick: skill === 'perfect' ? c.answer : rng.pick(c.options) })
      p.send({ type: 'next' })
    } else p.send({ type: 'next' })
  }
  return p.state
}

describe('mô phỏng cả màn', () => {
  test.each(levels)('$id $title: bot giỏi luôn thắng, bot đoán bừa gần như luôn thua', (lv) => {
    const runs = Array.from({ length: 200 }, (_, seed) => seed)
    const good = runs.map((seed) => simulate(lv, seed, 'perfect', 0.7))
    expect(good.every((s) => s.status === 'won')).toBe(true)
    expect(good.every((s) => stars(s.tally) === 3)).toBe(true)
    const lucky = runs.map((seed) => simulate(lv, seed, 'random', 0.7)).filter((s) => s.status === 'won').length
    expect(lucky).toBeLessThanOrEqual(2)
    const mean = (f: (s: BattleState) => number) => good.reduce((n, s) => n + f(s), 0) / good.length
    console.log(`${lv.id}: ${(mean((s) => s.elapsed) / 60).toFixed(1)} phút, ${mean((s) => s.tally.answered).toFixed(1)} câu, đoán bừa thắng ${lucky}/200`)
  })
})

describe('sao, tiền, lịch ôn', () => {
  const tally: Tally = { hearts: 5, correct: 10, answered: 10, solutionsSeen: 0, maxCombo: 10, crits: 3 }
  test('sao', () => {
    expect(stars(tally)).toBe(3)
    expect(stars({ ...tally, solutionsSeen: 1 })).toBe(2)
    expect(stars({ ...tally, correct: 8 })).toBe(2)
    expect(stars({ ...tally, hearts: 2 })).toBe(1)
  })
  test('đánh giỏi hơn thì thưởng nhiều hơn, trùm thưởng gấp bội', () => {
    expect(winCoins(tally, false)).toBeGreaterThan(winCoins({ ...tally, hearts: 1, crits: 0 }, false))
    expect(winCoins(tally, true)).toBeGreaterThan(winCoins(tally, false) + 100)
  })
  test('hộp Leitner: đúng khi tới hạn thì lên hộp, đúng sớm thì đứng yên, sai thì về hộp 1', () => {
    const day = 86_400_000
    const first = review(undefined, true, 0)
    expect(first).toMatchObject({ box: 1, due: day })
    expect(review(first, true, 1000)).toMatchObject({ box: 1, due: day })
    const second = review(first, true, day)
    expect(second).toMatchObject({ box: 2, due: 3 * day })
    expect(review(second, false, day)).toMatchObject({ box: 1, due: 2 * day, wrong: 1 })
  })
})

describe('học rồi đánh', () => {
  const lesson = lessonLevel(level, basics)
  const start = (from = 0) => new Player(lesson, { gentle: true, from })

  test('chương vỡ lòng đứng đầu, mỗi chương là một pha', () => {
    expect(lesson.phases.map((p) => p.title)).toEqual([basics, ...level.school].map((c) => c.title))
    expect(lessonLevel(level, null).phases).toHaveLength(level.school.length)
  })
  test('không đồng hồ, sai bao nhiêu cũng không mất tim', () => {
    const p = start().toQuestion()
    expect(p.state).toMatchObject({ stage: 'boss', untimed: true, hearts: 5 })
    p.send({ type: 'tick', dt: 9999 })
    expect(p.state.status).toBe('asking')
    for (let i = 0; i < 30; i++) p.wrong().toQuestion()
    expect(p.state).toMatchObject({ status: 'asking', hearts: 5, index: 0 })
  })
  test('hỏi đúng thứ tự đã soạn; câu sai được hỏi lại cho tới khi đúng', () => {
    const p = start().toQuestion()
    const ids = basics.questions.map((q) => q.id)
    expect(p.state.current!.q.id).toBe(ids[0])
    p.wrong()
    const right: string[] = []
    while (p.state.index === 0 && right.length < 10) {
      p.toQuestion()
      if (p.state.index > 0 || p.state.status !== 'asking') continue
      right.push(p.state.current!.q.id)
      p.right()
    }
    expect(right.toSorted()).toEqual(ids)
  })
  test('học hết các chương là thắng, và vào tiếp được từ chương đang dở', () => {
    const p = start(lesson.phases.length - 1).toQuestion()
    expect(p.state.index).toBe(lesson.phases.length - 1)
    for (let i = 0; i < 50 && p.state.status !== 'won'; i++) {
      p.toQuestion()
      if (p.state.status === 'asking') p.right()
    }
    expect(p.state.status).toBe('won')
  })
})

describe('bốc câu ngẫu nhiên', () => {
  const firstBoss = (recent: string[], seed: number) => {
    const p = new Player(level, { seed, startAt: 'boss', recent }).toQuestion()
    const asked: string[] = []
    while (p.state.index === 0 && p.state.status !== 'won') {
      if (p.state.status === 'asking') { asked.push(p.state.current!.q.id); p.right() } else p.toQuestion()
    }
    return asked
  }
  test('đánh lại thì gặp câu khác, chừng nào bộ còn câu lạ', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const before = firstBoss([], seed)
      const again = firstBoss(before, seed + 100)
      const spare = level.phases[0]!.pool.length - before.length
      expect(again.slice(0, spare).filter((id) => before.includes(id))).toEqual([])
    }
  })
  test('chương có ask chỉ hỏi bấy nhiêu câu, và mỗi lượt một khác', () => {
    const at = level.school.findIndex((c) => c.ask !== undefined)
    const chapter = level.school[at]!
    const lesson = lessonLevel(level, null)
    expect(lesson.phases[at]!.hp).toBe(chapter.ask)
    const openings = new Set(Array.from({ length: 30 }, (_, seed) => new Player(lesson, { seed, gentle: true, from: at }).toQuestion().state.current!.q.id))
    expect(openings.size).toBeGreaterThan(2)
  })
})

describe('phản đòn, kẻ thù cũ, di vật, đồ dùng', () => {
  const pickOnly: Level = { ...level, phases: level.phases.map((p) => ({ ...p, hp: 20, pool: levels.flatMap((l) => l.phases.flatMap((x) => x.pool)).filter((q) => q.kind === 'parry' && counterFor(q, new Rng(1))).slice(0, 12) })) }
  const boss = (o: Partial<BattleOptions> = {}, lv = pickOnly) => new Player(lv, { startAt: 'boss', ...o }).toQuestion()

  test('cứ ba câu chọn đúng thì boss cãi; bẻ đúng thì thêm sát thương, sai thì không mất gì', () => {
    const p = boss()
    for (let i = 0; i < 3; i++) { p.right(); if (i < 2) p.toQuestion() }
    const { hp, hearts } = p.state
    p.send({ type: 'next' })
    expect(p.state.status).toBe('counter')
    const c = p.state.counter!
    expect(c.options).toContain(c.answer)
    expect(c.claim).not.toBe(p.state.current!.q.kind === 'parry' && p.state.current!.q.answer)
    p.send({ type: 'counter', pick: c.answer })
    expect(p.state).toMatchObject({ hp: hp - 5, hearts, status: 'counter' })
    expect(p.send({ type: 'tick', dt: 999 }).state.status).toBe('counter')
    p.send({ type: 'next' })
    expect(p.state.status).toBe('asking')
    for (let i = 0; i < 3; i++) { p.right(); if (i < 2) p.toQuestion() }
    p.send({ type: 'next' })
    const before = p.state
    p.send({ type: 'tick', dt: 0.1 }).send({ type: 'counter', pick: before.counter!.options.find((o) => o !== before.counter!.answer)! })
    expect(p.state).toMatchObject({ hp: before.hp, hearts: before.hearts, combo: before.combo })
  })
  test('lời bẻ không bao giờ tự lộ đáp án', () => {
    for (const lv of levels) for (const q of lv.phases.flatMap((x) => x.pool)) {
      const c = counterFor(q, new Rng(5))
      if (!c || !('whyWrong' in q)) continue
      expect(c.answer, q.id).toBe(q.whyWrong[c.claim])
      expect(new Set(c.options).size, q.id).toBe(c.options.length)
      if (c.claim.length > 3) expect(c.answer.toLowerCase(), q.id).not.toContain(c.claim.toLowerCase())
    }
  })
  test('kẻ thù cũ lên đầu bộ bài, mỗi đợt một câu', () => {
    const ids = level.phases[0]!.pool.slice(-2).map((q) => q.id)
    for (let seed = 0; seed < 10; seed++) expect(ids).toContain(boss({ seed, first: ids }, level).state.current!.q.id)
  })
  test('Idempotency Key: sai lại đúng câu cũ thì không mất tim lần nữa', () => {
    const one: Level = { ...pickOnly, phases: pickOnly.phases.map((p) => ({ ...p, pool: p.pool.slice(0, 1) })) }
    const run = (relics: RelicId[]) => boss({ relics }, one).wrong().toQuestion().wrong().state.hearts
    expect([run([]), run(['idempotency-key'])]).toEqual([3, 4])
  })
  test('Khoá Nút Gửi: hai câu sai liền nhau chỉ mất một tim, câu thứ ba lại mất', () => {
    const p = boss({ relics: ['submit-lock'] })
    const hearts = [0, 1, 2].map(() => { p.toQuestion().wrong(); return p.state.hearts })
    expect(hearts).toEqual([4, 4, 3])
  })
  test('Đỏ Rồi Xanh: đúng lại câu từng sai thì chắc chắn chí mạng', () => {
    const one: Level = { ...pickOnly, phases: pickOnly.phases.map((p) => ({ ...p, pool: p.pool.slice(0, 1) })) }
    const p = boss({ relics: ['red-green'] }, one).wrong().toQuestion()
    p.send({ type: 'tick', dt: p.state.timeTotal * 0.9 }).right()
    expect(p.state.resolution).toMatchObject({ crit: true, damage: 15 })
  })
  test('AbortController: đổi câu một lần mỗi trận, không mất gì', () => {
    const p = boss({ relics: ['abort'] })
    const id = p.state.current!.q.id
    p.send({ type: 'abort' })
    expect(p.state).toMatchObject({ status: 'asking', hearts: 5, combo: 0 })
    const second = p.state.current!.q.id
    expect(second).not.toBe(id)
    p.send({ type: 'abort' })
    expect(p.state.current!.q.id).toBe(second)
  })
  test('COMMIT: vào lại từ pha đang dở', () => {
    expect(boss({ startPhase: 2 }).state.index).toBe(2)
    expect(boss({ startPhase: 99 }).state.index).toBe(level.phases.length - 1)
  })
  test('Để Em Kiểm Lại: mỗi pha một lần, xem thẻ mà vẫn chí mạng', () => {
    const p = boss({ relics: ['recheck'] })
    p.send({ type: 'hint', level: 2 }).right()
    expect(p.state.resolution!.crit).toBe(true)
    p.toQuestion().send({ type: 'hint', level: 2 }).right()
    expect(p.state.resolution!.crit).toBe(false)
  })
  test('đồ dùng: Linter bỏ một đáp án sai, Cà phê thêm giờ, Rollback cứu một lần; xài là hết 3 sao', () => {
    const p = boss({ items: ['linter', 'coffee', 'rollback'], hearts: 1 })
    const n = p.state.current!.options.length
    p.send({ type: 'item', id: 'linter' })
    expect(p.state.current!.options).toHaveLength(n - 1)
    expect(p.state.current!.options).toContain((p.state.current!.q as { answer: string }).answer)
    const t = p.state.timeLeft
    p.send({ type: 'item', id: 'coffee' }).send({ type: 'item', id: 'coffee' })
    expect(p.state.timeLeft).toBe(t + 12)
    p.wrong()
    expect(p.state).toMatchObject({ hearts: 2, items: [] })
    expect(p.state.tally.items).toBe(3)
    expect(stars({ ...p.state.tally, hearts: 5, correct: 10, answered: 10 })).toBe(2)
  })
})

test('Overdrive: dòng có dấu và ký hiệu lạ vẫn gõ hết được, gõ dở rồi chạm mảnh cũng được', () => {
  const rng = new Rng(3)
  let od = startOverdrive('Đọc lỗi → sửa một chỗ…', rng)
  for (const c of 'docloisuamotcho') { const r = typeChar(od, c); expect(r.hit, c).toBe(true); od = r.od }
  expect(overdriveDone(od)).toBe(true)
  od = startOverdrive('WHERE id = $1', rng)
  od = typeChar(od, 'w').od
  const r = pickChunk(od, od.chunks.findIndex((c) => c.text === 'WHERE'))
  expect(r.hit).toBe(true)
  expect(r.od.pos).toBe(6)
})
