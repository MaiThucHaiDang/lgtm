import type { Level, PipeItem, World } from '../content/schema'
import type { Look } from '../content/shop'
import type { BattleFx } from '../engine/battle'
import type { PipeRun } from '../engine/pipeline'

export type Graphics = '2d' | '3d'
export interface MountOptions {
  level: Level
  world: World
  calm: boolean
  shake: boolean
  look?: Look
  cue: (name: string, step?: number) => void
}
/** Những gì giao diện được ra lệnh cho sân khấu. Bản 2D (Phaser) và bản 3D (three.js) đều nhận đủ. */
export interface ArenaStage {
  aside(on: boolean): void
  playIntro(): Promise<void>
  skipIntro(): void
  setCombo(value: number): void
  throwChar(char: string, crit: boolean): void
  returnChar(char: string): void
  nextRound(index: number): void
  fall(): void
  playVictory(line: string): Promise<void>
}
export interface Arena {
  scene: ArenaStage
  play(fx: BattleFx, run: PipeRun | null, kind: string): void
  setTension(value: number): void
  previewOrder(items: PipeItem[] | null): void
  destroy(): void
}
type Mounted = { arena: Arena; ready: Promise<void> }
type Engine = { mount: (parent: HTMLElement, options: MountOptions) => Mounted }

/** Chỉ tải đúng bộ máy đang dùng: chơi 3D thì khỏi tải Phaser, chơi 2D thì khỏi tải three.js. */
export const loadEngine = (g: Graphics): Promise<Engine> => (g === '3d' ? import('../arena3d') : import('./phaser'))

/** Dựng sân khấu. `ready` xong thì mới ra lệnh được. Máy không chạy nổi 3D thì tự về 2D, trận vẫn đánh được. */
export function mountArena(parent: HTMLElement, graphics: Graphics, options: MountOptions): { arena: Arena; ready: Promise<void> } {
  let real: Arena | null = null
  let gone = false
  const start = async (g: Graphics) => {
    const { mount } = await loadEngine(g)
    if (gone) return
    const m = mount(parent, options)
    real = m.arena
    await m.ready
  }
  const ready = start(graphics).catch((e: unknown) => {
    if (graphics === '2d' || gone) throw e
    console.warn('không chạy được 3D, chuyển về 2D', e)
    real?.destroy()
    real = null
    return start('2d')
  })
  const scene: ArenaStage = {
    aside: (on) => real?.scene.aside(on),
    playIntro: async () => real?.scene.playIntro(),
    skipIntro: () => real?.scene.skipIntro(),
    setCombo: (v) => real?.scene.setCombo(v),
    throwChar: (c, crit) => real?.scene.throwChar(c, crit),
    returnChar: (c) => real?.scene.returnChar(c),
    nextRound: (i) => real?.scene.nextRound(i),
    fall: () => real?.scene.fall(),
    playVictory: async (line) => real?.scene.playVictory(line),
  }
  return {
    ready,
    arena: {
      scene,
      play: (fx, run, kind) => real?.play(fx, run, kind),
      setTension: (v) => real?.setTension(v),
      previewOrder: (items) => real?.previewOrder(items),
      destroy() { gone = true; real?.destroy(); real = null },
    },
  }
}
