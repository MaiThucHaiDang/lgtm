import type Phaser from 'phaser'
import { rendered } from '../art'
import type { Pt } from '../svg'
import { BossRig, setUnit, type Stage } from './BossRig'
import { GATE_COLORS, eyes } from './sphinx.art'
import { num } from '../svg'

const art = {
  ...rendered('sphinx', ['halo', 'tail', 'wingBackL', 'wingBackR', 'wingFrontL', 'wingFrontR', 'body', 'legs', 'gate0', 'gate1', 'gate2', 'collar', 'nemes', 'jaw', 'face', 'crest']),
  ...eyes,
}
const ORIGIN: Pt = [240, 420]
const NECK: Pt = [240, 214]

export class Sphinx extends BossRig {
  static readonly art = art
  private readonly parts: Record<keyof typeof art, Phaser.GameObjects.Image>
  private readonly head: Phaser.GameObjects.Container
  private readonly gatePulse: Record<number, number> = { 0: 0, 1: 0, 2: 0 }

  constructor(stage: Stage) {
    super(stage, 'sphinx', ORIGIN)
    const head = stage.scene.add.container(NECK[0] - ORIGIN[0], NECK[1] - ORIGIN[1])
    const parts = {} as typeof this.parts
    const add = (keys: (keyof typeof art)[], parent?: Phaser.GameObjects.Container) => {
      for (const k of keys) parts[k] = parent ? this.place(k, art[k], parent, NECK) : this.place(k, art[k])
    }
    add(['halo', 'tail', 'wingBackL', 'wingBackR', 'wingFrontL', 'wingFrontR', 'body', 'legs', 'gate0', 'gate1', 'gate2', 'collar'])
    this.root.add(head)
    add(['nemes', 'jaw', 'face', 'eyeL', 'eyeR', 'pupilL', 'pupilR', 'crest'], head)
    this.parts = parts
    this.head = head
  }

  mouth = (): Pt => [0, -222]
  center = (): Pt => [0, -210]

  protected armor(stage: number) {
    const p = this.parts
    return stage === 0 ? [p.wingFrontR, p.wingFrontL] : [p.crest, p.wingBackR]
  }

  override showcase(kind: string, choice: string | null) {
    const gate = kind === 'parry' ? ['401', '403', '404'].indexOf(choice ?? '') : -1
    if (gate < 0) return
    this.gatePulse[gate] = 1
    const img = this.parts[`gate${gate}` as 'gate0']
    const [x, y] = this.toStage([img.x, img.y - 40])
    this.stage.burst(x, y, num(GATE_COLORS[gate]!), 16)
    this.stage.scene.tweens.add({ targets: this.gatePulse, [gate]: 0, duration: 900, ease: 'Quad.In' })
  }

  protected animate(t: number, _dt: number, [lx, ly]: Pt) {
    const { telegraph, strike, hurt, jaw } = this.pose
    const p = this.parts
    const breath = Math.sin(t * 1.5)
    const shiver = telegraph > 0.75 ? Math.sin(t * 46) * (telegraph - 0.75) * 5 : 0

    p.halo.rotation = t * (0.1 + telegraph * 0.5)
    setUnit(p.halo, 1 + telegraph * 0.07 + Math.sin(t * 2.2) * 0.012)
    p.halo.alpha = 0.72 + telegraph * 0.28

    const flap = Math.sin(t * 1.15) * 0.045 + telegraph * 0.2 - strike * 0.42 + hurt * 0.16
    p.wingBackL.rotation = flap
    p.wingBackR.rotation = -flap
    p.wingFrontL.rotation = Math.sin(t * 1.15 - 0.6) * 0.06 + telegraph * 0.14 - strike * 0.55 + hurt * 0.2
    p.wingFrontR.rotation = -p.wingFrontL.rotation

    setUnit(p.body, 1, 1 + breath * 0.009)
    p.collar.y = 215 - ORIGIN[1] - breath * 1.6
    p.tail.rotation = Math.sin(t * 1.8) * 0.09

    this.head.x = shiver + hurt * 10
    this.head.y = NECK[1] - ORIGIN[1] - breath * 2.6 - telegraph * 7 + strike * 20 + hurt * 4
    this.head.rotation = lx * 0.035 + Math.sin(t * 0.8) * 0.012 + hurt * 0.1
    this.head.setScale(1 + strike * 0.12)
    p.jaw.y = art.jaw.pivot[1] - NECK[1] + (jaw + strike + telegraph * 0.35) * 11
    for (const [pupil, home] of [[p.pupilL, art.pupilL], [p.pupilR, art.pupilR]] as const) {
      pupil.x = home.pivot[0] - NECK[0] + lx * 6
      pupil.y = home.pivot[1] - NECK[1] + ly * 2.6
      setUnit(pupil, 0.8 + telegraph * 0.9 + Math.sin(t * 3) * 0.06)
    }
    // Chớp mắt thỉnh thoảng cho có hồn.
    const blink = t % 4.3 < 0.12 ? 0.12 : 1
    setUnit(p.eyeL, 1, blink)
    setUnit(p.eyeR, 1, blink)
    if (p.crest.visible) setUnit(p.crest, 1 + Math.sin(t * 2.6) * 0.03 + telegraph * 0.14)

    for (const [i, k] of (['gate0', 'gate1', 'gate2'] as const).entries()) {
      const pulse = this.gatePulse[i]!
      setUnit(p[k], 1 + pulse * 0.16, 1 + Math.sin(t * 2 + i * 1.4) * 0.018 + pulse * 0.3)
      p[k].alpha = 0.84 + Math.sin(t * 2 + i * 1.4) * 0.1 + pulse * 0.2
    }
  }
}
