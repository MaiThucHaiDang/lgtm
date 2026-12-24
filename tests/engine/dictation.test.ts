import { describe, expect, test } from 'vitest'
import voices from '../../src/audio/voice/index.json'
import { keysOf, lineById, lines, listenLevels, spelled } from '../../src/content/english'
import { EARS, spellClips, startDictation, stepDictation, worstPairs, type Dictation, type DictationFx } from '../../src/engine/dictation'

const packs = voices as Record<string, Record<string, number[][]>>
const start = (i: number, seed = 1) => stepDictation(startDictation(listenLevels[i]!, seed, false), { type: 'next' }).state
const type = (s: Dictation, text: string) => [...text].reduce<{ s: Dictation; fx: DictationFx[] }>((a, char) => {
  const r = stepDictation(a.s, { type: 'key', char })
  return { s: r.state, fx: [...a.fx, ...r.fx] }
}, { s, fx: [] })

describe('nghe rồi gõ', () => {
  test('mọi màn đánh thắng được, và mọi tiếng cần dùng đều đã thu', () => {
    const letters = Object.entries(packs).filter(([k]) => k.startsWith('letters-')).map(([, v]) => v)
    expect(letters).toHaveLength(8)
    const recorded = (id: string) => (lineById.has(id) ? Object.values(packs).some((p) => id in p) : letters.every((p) => id in p))
    for (const [i, level] of listenLevels.entries()) {
      for (const id of level.pairs.flatMap((p) => p.hear)) expect([level.id, id, recorded(id)]).toEqual([level.id, id, true])
      let s = startDictation(level, 7 + i, false)
      for (let guard = 0; guard < 400 && s.status !== 'won'; guard++) {
        s = stepDictation(s, { type: 'next' }).state
        if (s.status !== 'listening') continue
        for (const id of s.prompt.clips) expect([id, recorded(id)]).toEqual([id, true])
        s = type(s, s.prompt.keys).s
      }
      expect([level.id, s.status, s.ears]).toEqual([level.id, 'won', EARS])
    }
  })
  test('gõ sai thì ký tự dội về, mất tim, đứt combo; sai ba lần thì được mách', () => {
    let s = start(0)
    const want = s.prompt.keys[0]!
    const bad = want === 'Z' ? 'X' : 'Z'
    const one = type(s, bad)
    expect(one.fx).toEqual([{ type: 'back', char: bad, want, ears: EARS - 1 }])
    expect(one.s).toMatchObject({ at: 0, combo: 0, ears: EARS - 1 })
    s = type(one.s, bad + bad).s
    expect(s).toMatchObject({ at: 1, ears: EARS - 3, given: [0] })
    expect(worstPairs(s.misses)).toEqual([{ want, got: bad, times: 3 }])
  })
  test('chữ thường, dấu câu, khoảng trắng', () => {
    const s = start(0)
    expect(type(s, ' £.').s).toBe(s)
    expect(type(s, s.prompt.keys.toLowerCase()).s.status).toBe('solved')
    expect(keysOf('SW1A 2AA')).toBe('SW1A2AA')
    expect(keysOf('£45.50')).toBe('4550')
  })
  test('nghe lại lần đầu miễn phí, từ lần hai đọc chậm và mất combo', () => {
    let s: Dictation = { ...start(0), combo: 6 }
    const a = stepDictation(s, { type: 'replay' })
    expect([a.state.combo, a.fx]).toEqual([6, [{ type: 'say', slow: false }]])
    s = stepDictation(a.state, { type: 'replay' }).state
    expect(s.combo).toBe(0)
  })
  test('hết giờ thì trúng đòn nhưng câu vẫn còn; hết tim thì thua', () => {
    let s = stepDictation(start(3), { type: 'heard' }).state
    const { prompt } = s
    s = stepDictation(s, { type: 'tick', dt: 999 }).state
    expect(s).toMatchObject({ ears: EARS - 1, status: 'typing', prompt })
    for (let i = 0; i < EARS; i++) s = stepDictation(s, { type: 'tick', dt: 999 }).state
    expect(s.status).toBe('lost')
  })
  test('hai chữ giống nhau thì đọc double', () => {
    expect(spellClips('Beattie')).toEqual(['b', 'e', 'a', 'double', 't', 'i', 'e'])
    expect(spellClips('BH8 8JA')).toEqual(['b', 'h', 'double', '8', 'j', 'a'])
    expect(spelled.every((x) => keysOf(x).length >= 4)).toBe(true)
  })
  test('câu có chỗ trống: đủ nghĩa và mẹo, gõ sai thì nhớ lại để nghe sau trận', () => {
    for (const l of lines.filter((x) => x.ask)) expect([l.id, l.ask!.split('…').length, Boolean(l.vi && l.note), l.ask!.includes('[[')]).toEqual([l.id, 2, true, false])
    let s = start(10)
    expect(s.prompt.ask).toContain('…')
    const bad = s.prompt.keys[0] === 'Z' ? 'X' : 'Z'
    s = type(s, bad + bad).s
    expect(s.slips).toEqual(s.prompt.clips)
  })
  test('nội dung: id không trùng, có chữ để gõ', () => {
    expect(new Set(lines.map((l) => l.id)).size).toBe(lines.length)
    for (const l of lines) expect(keysOf(l.show).length).toBeGreaterThan(0)
  })
})
