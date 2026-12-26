import 'fake-indexeddb/auto'
import { describe, expect, it, test } from 'vitest'
import { pullIn } from '../../src/engine/srs'
import { readyIds, settle } from '../../src/engine/wanted'
import { balance } from '../../src/engine/wallet'
import { applyLog, emptySave, exportSave, importSave, itemCount, loadSave, migrate, storeSave, type Save } from '../../src/save'
import { mergeSave } from '../../src/save/merge'
import { board, progress } from '../../src/save/progress'

describe('bản lưu', () => {
  it('ghi rồi đọc lại đúng thứ đã ghi, lần ghi sau thắng lần trước', async () => {
    void storeSave({ ...emptySave(), touched: 5 })
    await storeSave({ ...emptySave(), touched: 42, seen: ['http.401-403-404'] })
    expect(await loadSave()).toMatchObject({ touched: 42, seen: ['http.401-403-404'] })
  })

  it('kết nối bị hệ điều hành đóng thì mở lại, không mất lần ghi', async () => {
    const real = IDBDatabase.prototype.transaction
    let calls = 0
    IDBDatabase.prototype.transaction = function (...a: Parameters<typeof real>) {
      if (calls++ === 0) throw new DOMException('đã đóng', 'InvalidStateError')
      return real.apply(this, a)
    }
    await storeSave({ ...emptySave(), touched: 77 })
    IDBDatabase.prototype.transaction = real
    expect((await loadSave()).touched).toBe(77)
    expect(calls).toBeGreaterThan(1)
  })

  it('bản lưu cũ thiếu mục mới thì được bù mặc định, không mất tiến độ', () => {
    const old = { version: 1, coins: 9, settings: { music: 0.1 }, levels: { '13-05': { stars: 2, wins: 1, lossStreak: 0, bestCombo: 4, seconds: 60 } } }
    const s = migrate(old)
    expect(balance(s.wallet)).toBe(9)
    expect(s.levels['13-05']!.stars).toBe(2)
    expect(s.settings).toMatchObject({ music: 0.1, sfx: emptySave().settings.sfx })
  })

  it('bản lưu hỏng thì bắt đầu lại chứ không sập', () => {
    const bare = ({ device: _d, ...rest }: Save) => rest
    expect(bare(migrate(undefined))).toEqual(bare(emptySave()))
    expect(bare(migrate('rác'))).toEqual(bare(emptySave()))
  })

  it('trả lời đúng thì thẻ lên hộp, sai thì tụt', () => {
    const entry = { concept: 'sql.placeholder', correct: true } as Parameters<typeof applyLog>[1][number]
    const up = applyLog({}, [entry], 0)
    const down = applyLog(up, [{ ...entry, correct: false }], 0)
    expect(up['sql.placeholder']!.box).toBeGreaterThanOrEqual(1)
    expect(down['sql.placeholder']!.box).toBeLessThanOrEqual(up['sql.placeholder']!.box)
  })
})

describe('tiền và nhiệm vụ', () => {
  const noon = new Date(2026, 11, 28, 12) // thứ Hai
  test('qua màn chỉ được tiền lần đầu', () => {
    const pays = [{ key: 'win:13-05', amount: 100, label: 'x' }]
    const a = progress(emptySave(), noon, { pays })
    expect(a.got).toEqual([{ label: 'x', coins: 100 }])
    const b = progress(a.save, noon, { pays })
    expect(b.got).toEqual([])
    expect(balance(b.save.wallet)).toBe(100)
  })
  test('mặc đồ đắt thì phần thưởng tăng theo', () => {
    const s = { ...emptySave(), worn: { suit: 'suit-lgtm' } }
    expect(progress(s, noon, { pays: [{ key: 'win:13-05', amount: 100, label: 'x' }] }).got[0]!.coins).toBe(200)
  })
  test('bản lưu cũ: giữ số xu và đồ dùng, màn đã thắng không trả tiền lần nữa', () => {
    const s = migrate({ version: 1, coins: 300, items: { linter: 2 }, daily: { day: 5, done: ['learn'], streak: 1, best: 1, total: 1, stamps: [5] }, levels: { '13-05': { stars: 2, wins: 1, learned: 1, lossStreak: 0, bestCombo: 4, seconds: 60 } } })
    expect(balance(s.wallet)).toBe(300)
    expect(itemCount(s, 'linter')).toBe(2)
    expect(progress(s, noon, { pays: [{ key: 'win:13-05', amount: 100, label: 'x' }, { key: 'lesson:13-05', amount: 50, label: 'y' }] }).got).toEqual([])
    expect(s.daily).toMatchObject({ streak: 1, stamps: [5] })
  })
  test('nhiệm vụ lên bậc: xong bậc một thì có thưởng ngay, bậc hai hiện ra; làm hết thì có rương', () => {
    const a = progress(emptySave(), noon, { tally: { right: 10 } })
    expect(a.done.map((d) => d.label)).toEqual(['Trả lời đúng 10 câu'])
    expect(progress(a.save, noon, { tally: { right: 1 } }).done).toEqual([])
    const all = progress(a.save, noon, { tally: Object.fromEntries(board(a.save, noon).dayLines.flat().map((q) => [q.stat, q.goal])) })
    expect(all.done.map((d) => d.label)).toContain('Rương Vàng')
  })
  test('ngày mới thì đếm lại từ đầu, tuần thì cộng dồn', () => {
    const a = progress(emptySave(), noon, { tally: { right: 50 } }).save
    const b = progress(a, new Date(2026, 11, 29, 12), { tally: { right: 3 } }).save
    const x = board(b, new Date(2026, 11, 29, 12))
    expect([x.dayTally.right, x.weekTally.right]).toEqual([3, 53])
    expect(board(b, new Date(2027, 0, 4, 12)).weekTally).toEqual({})
  })
})

describe('gộp bản lưu của hai máy', () => {
  const noon = new Date(2026, 11, 28, 12)
  const win = (s: Save, id: string) => progress(s, noon, { pays: [{ key: `win:${id}`, amount: 100, label: id }], tally: { win: 1 }, change: (v) => ({ ...v, touched: v.touched + 1, levels: { ...v.levels, [id]: { stars: 2, wins: 1, lossStreak: 0, bestCombo: 3, seconds: 60 } } }) }).save
  const strip = ({ device: _d, settings: _s, ...rest }: Save) => rest
  test('hai máy chơi offline rồi gộp: không mất màn nào, không cộng tiền hai lần', () => {
    const base = win(emptySave(), '01-01')
    const phone = win({ ...base, device: 'phone' }, '01-02')
    const laptop = win({ ...base, device: 'laptop' }, '01-03')
    const m = mergeSave(phone, laptop)
    expect(Object.keys(m.levels).sort()).toEqual(['01-01', '01-02', '01-03'])
    expect(m.wallet.income).toMatchObject({ 'win:01-01': 100, 'win:01-02': 100, 'win:01-03': 100 })
    expect(strip(mergeSave(laptop, phone))).toEqual(strip(m))
    expect(mergeSave(m, laptop)).toEqual(m)
    expect(mergeSave(m, m)).toEqual(m)
  })
  test('điểm kể lại chuyến thư giữ lần cao nhất của hai máy', () => {
    const [a, b] = [{ ...emptySave(), tells: { login: 6, pay: 9 } }, { ...emptySave(), tells: { login: 8 } }]
    expect(mergeSave(a, b).tells).toEqual({ login: 8, pay: 9 })
  })
  test('cùng qua một màn ở hai máy thì chỉ tính một phần thưởng', () => {
    const m = mergeSave(win({ ...emptySave(), device: 'a' }, '01-01'), win({ ...emptySave(), device: 'b' }, '01-01'))
    expect(m.wallet.income['win:01-01']).toBe(100)
  })
  test('đồ đang mặc theo máy đổi sau cùng, âm lượng thì mỗi máy một kiểu', () => {
    const a = { ...emptySave(), touched: 5, worn: { cloak: 'cloak-dark' }, settings: { ...emptySave().settings, music: 0 } }
    const b = { ...emptySave(), touched: 9, worn: { cloak: 'cloak-500' } }
    expect(mergeSave(a, b)).toMatchObject({ worn: { cloak: 'cloak-500' }, settings: { music: 0 }, touched: 9 })
  })
  test('đặt ngày thi rồi đồng bộ: thẻ đã kéo lại gần không bị bản cũ trên mạng đẩy ra xa', () => {
    const DAY = 86_400_000
    const cloud = { ...emptySave(), touched: 1, cards: { a: { box: 5, due: 15 * DAY, seen: 6, wrong: 0 } } }
    const set = { ...cloud, device: 'phone', touched: 2, examDate: '2027-01-04', cards: pullIn(cloud.cards, 0, 4) }
    expect(mergeSave(set, cloud).cards['a']!.due).toBe(DAY)
    expect(mergeSave(cloud, set).cards['a']!.due).toBe(DAY)
    // Máy kia làm việc khác sau đó mà chưa biết có ngày thi: ngày thi vẫn thắng, thẻ cũng vậy.
    expect(mergeSave({ ...cloud, touched: 9 }, set)).toMatchObject({ examDate: '2027-01-04', cards: { a: { due: DAY } } })
  })
  test('xoá ngày thi rồi đồng bộ: ngày thi không sống lại, lịch ôn về như cũ', () => {
    const DAY = 86_400_000
    const cards = { a: { box: 5, due: 15 * DAY, seen: 6, wrong: 0 } }
    const cloud = { ...emptySave(), touched: 1, examDate: '2027-01-04', cards: pullIn(cards, 0, 4) }
    const wiped = { ...cloud, touched: 2, examDate: '', cards: pullIn(cloud.cards, 0, null) }
    expect(mergeSave(wiped, cloud)).toMatchObject({ examDate: '', cards })
    expect(mergeSave(cloud, wiped)).toMatchObject({ examDate: '', cards })
  })
  test('kẻ thù cũ đã bắt đủ hai lần thì gộp với bản cũ cũng không quay lại', () => {
    const H = 3_600_000
    const cloud = { ...emptySave(), touched: 1, wanted: { q: { misses: 1, caught: 1, at: 0 } } }
    const { list, caught } = settle(cloud.wanted, [{ questionId: 'q', concept: 'c', correct: true, hint: 0 }], 30 * H)
    expect(caught).toEqual(['q'])
    expect(readyIds(mergeSave({ ...cloud, touched: 2, wanted: list }, cloud).wanted!, 99 * H)).toEqual([])
  })
})

it('file sao lưu hỏng ruột thì từ chối, file lành thì vào với mã máy mới', () => {
  const s = emptySave()
  expect(importSave(JSON.stringify({ game: 'lgtm', ...s, levels: null }))).toBeNull()
  expect(importSave(JSON.stringify({ game: 'lgtm', ...s, cards: null }))).toBeNull()
  expect(importSave(JSON.stringify({ game: 'lgtm', ...s, wallet: {} }))).toBeNull()
  const ok = importSave(exportSave(s))!
  expect(ok.device).not.toBe(s.device)
  expect(ok.levels).toEqual(s.levels)
})
