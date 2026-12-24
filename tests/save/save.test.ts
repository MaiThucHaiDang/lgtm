import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { applyLog, emptySave, loadSave, migrate, storeSave } from '../../src/save'

describe('bản lưu', () => {
  it('ghi rồi đọc lại đúng thứ đã ghi, lần ghi sau thắng lần trước', async () => {
    void storeSave({ ...emptySave(), coins: 5 })
    await storeSave({ ...emptySave(), coins: 42, seen: ['http.401-403-404'] })
    expect(await loadSave()).toMatchObject({ coins: 42, seen: ['http.401-403-404'] })
  })

  it('bản lưu cũ thiếu mục mới thì được bù mặc định, không mất tiến độ', () => {
    const old = { version: 1, coins: 9, settings: { music: 0.1 }, levels: { '13-05': { stars: 2, wins: 1, lossStreak: 0, bestCombo: 4, seconds: 60 } } }
    const s = migrate(old)
    expect(s.coins).toBe(9)
    expect(s.levels['13-05']!.stars).toBe(2)
    expect(s.settings).toMatchObject({ music: 0.1, sfx: emptySave().settings.sfx })
  })

  it('bản lưu hỏng thì bắt đầu lại chứ không sập', () => {
    expect(migrate(undefined)).toEqual(emptySave())
    expect(migrate('rác')).toEqual(emptySave())
  })

  it('trả lời đúng thì thẻ lên hộp, sai thì tụt', () => {
    const entry = { concept: 'sql.placeholder', correct: true } as Parameters<typeof applyLog>[1][number]
    const up = applyLog({}, [entry], 0)
    const down = applyLog(up, [{ ...entry, correct: false }], 0)
    expect(up['sql.placeholder']!.box).toBeGreaterThanOrEqual(1)
    expect(down['sql.placeholder']!.box).toBeLessThanOrEqual(up['sql.placeholder']!.box)
  })
})
