import { describe, expect, test } from 'vitest'
import { mergeDaily, stamp, today, type Daily } from '../../src/engine/daily'
import { dayOf, daysLeft } from '../../src/save/calendar'
import { readyIds, settle } from '../../src/engine/wanted'

const H = 3_600_000
const log = (questionId: string, correct: boolean) => ({ questionId, concept: 'c', correct, hint: 0 as const })

describe('nhiệm vụ mỗi ngày', () => {
  test('ngày mới bắt đầu lúc 4 giờ sáng', () => {
    const day = dayOf(new Date(2026, 11, 25, 12))
    expect(dayOf(new Date(2026, 11, 26, 3, 59))).toBe(day)
    expect(dayOf(new Date(2026, 11, 26, 4, 1))).toBe(day + 1)
  })
  const play = (days: number[]) => days.reduce<Daily | undefined>((d, day) => stamp(d, day), undefined)!
  test('học nhiều lần trong ngày vẫn chỉ một dấu', () => {
    expect(play([100, 100, 100])).toMatchObject({ streak: 1, total: 1, stamps: [100] })
  })
  test('chuỗi: nghỉ hai ngày trong tuần vẫn còn, nghỉ ba ngày thì đứt mà kỷ lục còn nguyên', () => {
    expect(play([100, 101, 104]).streak).toBe(3)
    expect(play([100, 101, 105])).toMatchObject({ streak: 1, best: 2, total: 3 })
    expect(play([100, 102, 104, 106]).streak).toBe(1)
  })
  test('chỉnh đồng hồ lùi thì không mất gì', () => {
    const d = play([100])
    expect(today(d, 90)).toEqual(d)
    expect(stamp(d, 90)).toEqual(d)
  })
  test('gộp hai máy: máy này học hôm trước, máy kia học hôm sau thì chuỗi nối liền', () => {
    const phone = play([100, 102])
    const laptop = play([101, 103])
    expect(mergeDaily(phone, laptop)).toMatchObject({ streak: 4, stamps: [100, 101, 102, 103] })
    const m = mergeDaily(phone, laptop)
    expect(mergeDaily(m, laptop)).toEqual(m)
    expect(mergeDaily(phone, undefined)).toBe(phone)
  })
  test('đếm ngược ngày thi', () => {
    const now = new Date(2027, 0, 5, 23)
    expect([daysLeft('2027-01-07', now), daysLeft('2027-01-05', now), daysLeft('2027-01-04', now), daysLeft(undefined, now)]).toEqual([2, 0, null, null])
  })
})

describe('kẻ thù cũ', () => {
  test('sai thì lên bảng; phải để qua đêm mới bắt được; bắt hai lần ở hai ngày thì gỡ', () => {
    const a = settle({}, [log('q', false), log('q', true)], 0)
    expect(a.list).toEqual({ q: { misses: 1, caught: 0, at: 0 } })
    expect(readyIds(a.list, 5 * H)).toEqual([])
    expect(settle(a.list, [log('q', true)], 5 * H)).toEqual({ list: a.list, caught: [] })
    expect(readyIds(a.list, 21 * H)).toEqual(['q'])
    const b = settle(a.list, [log('q', true)], 21 * H)
    expect(b.caught).toEqual(['q'])
    expect(readyIds(b.list, 22 * H)).toEqual([])
    expect(settle(b.list, [log('q', true)], 50 * H)).toEqual({ list: { q: { misses: 1, caught: 2, at: 50 * H } }, caught: ['q'] })
    expect(readyIds(settle(b.list, [log('q', true)], 50 * H).list, 99 * H)).toEqual([])
  })
  test('sai lại thì đếm thêm và phải bắt lại từ đầu; giữ tối đa 40 câu mới nhất', () => {
    const l = settle({ q: { misses: 1, caught: 1, at: 0 } }, [log('q', false)], 30 * H).list
    expect(l['q']).toMatchObject({ misses: 2, caught: 0 })
    const many = settle({}, Array.from({ length: 60 }, (_, i) => log(`q${i}`, false)), 0).list
    expect(Object.keys(many)).toHaveLength(40)
  })
})

test('nghỉ dài rồi học lại thì chuỗi lên đều từng ngày, không kẹt ở 1', () => {
  const run = (days: number[]) => { let d: Daily | undefined; const out: number[] = []; for (const x of days) { d = stamp(d, x); out.push(d.streak) } return out }
  expect(run([100, 101, 102, 103, 120, 121, 122, 123, 124])).toEqual([1, 2, 3, 4, 1, 2, 3, 4, 5])
  expect(run([1, 2, 3, 7, 8, 9])).toEqual([1, 2, 3, 1, 2, 3])
})
