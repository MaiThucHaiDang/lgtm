import type Phaser from 'phaser'
import { rendered } from '../art'
import { num, orb, type Part, type Pt } from '../svg'
import { BossRig, setUnit, type Stage } from './BossRig'

// Khung xương chung cho boss dáng người, dựng bằng tools/art/humans.py. Mỗi con khác nhau ở hình và vài con số dưới đây.
const ORIGIN: Pt = [240, 420]
type Piece = 'back' | 'body' | 'head' | 'hat' | 'armR' | 'armL' | 'padL' | 'padR'

interface Look {
  pieces: readonly Piece[]
  /** Đốm sáng trong mắt: màu, độ cao, khoảng cách tới giữa mặt. */
  eyes: { color: string; y: number; gap: number }
  mouth: Pt
  /** Vung mạnh hay nhẹ. */
  swing?: number
  /** Lơ lửng lên xuống. */
  float?: number
  /** Nắp rương há ra khi gầm và ra đòn. */
  gape?: number
  /** Cánh vỗ. */
  flap?: number
  /** Vật sau lưng xoay tròn. */
  spin?: boolean
}

export function human(name: string, look: Look) {
  const art: Record<string, Part> = {
    ...rendered(name, look.pieces),
    glint: { box: [-14, -14, 28, 28], pivot: [0, 0], body: orb(0, 0, 13, look.eyes.color, { alpha: 0.9 }) },
  }
  const neck = art['head']!.pivot
  return class Human extends BossRig {
    static readonly art = art
    readonly p: Partial<Record<Piece, Phaser.GameObjects.Image>> = {}
    readonly top: Phaser.GameObjects.Container
    readonly glints: Phaser.GameObjects.Image[]

    constructor(stage: Stage) {
      super(stage, name, ORIGIN)
      const has = (k: Piece) => look.pieces.includes(k)
      for (const k of ['back', 'body'] as const) if (has(k)) this.p[k] = this.place(k, art[k]!)
      this.top = stage.scene.add.container(neck[0] - ORIGIN[0], neck[1] - ORIGIN[1])
      this.root.add(this.top)
      this.p.head = this.place('head', art['head']!, this.top, neck)
      this.glints = [-1, 1].map((k) => {
        const g = this.image('glint', this.top, k * look.eyes.gap, look.eyes.y - neck[1])
        return g.setBlendMode('ADD')
      })
      if (has('hat')) this.p.hat = this.place('hat', art['hat']!, this.top, neck)
      for (const k of ['armR', 'armL', 'padL', 'padR'] as const) if (has(k)) this.p[k] = this.place(k, art[k]!)
    }

    mouth = (): Pt => [this.top.x + look.mouth[0] - neck[0], this.top.y + look.mouth[1] - neck[1]]
    center = (): Pt => [0, 230 - ORIGIN[1]]

    protected armor(stage: number) {
      const { padL, padR, hat, back } = this.p
      // Dơi giữ đôi cánh tới cuối trận: rụng mất thì chỉ còn cục lông.
      return (stage === 0 ? [padL ?? (name === 'bat' ? undefined : back), padR] : [hat ?? (name === 'bat' ? undefined : back)]).filter((i) => i !== undefined)
    }

    override showcase() {
      const [x, y] = this.toStage([(this.p.armR?.x ?? 0) + 50, -120])
      this.stage.burst(x, y, num(look.eyes.color), 14)
    }

    protected animate(t: number, _dt: number, [lx]: Pt) {
      const { telegraph, strike, hurt, jaw } = this.pose
      const { p } = this
      const k = look.swing ?? 1
      const breath = Math.sin(t * 1.6)
      const lift = -(look.float ?? 0) * (1 + Math.sin(t * 1.3))
      const shiver = telegraph > 0.75 ? Math.sin(t * 46) * (telegraph - 0.75) * 5 : 0
      if (p.body) {
        setUnit(p.body, 1 + breath * 0.004, 1 + breath * 0.008)
        p.body.rotation = hurt * 0.03 - strike * 0.03
        p.body.y = lift
      }
      if (p.back) {
        p.back.y = art['back']!.pivot[1] - ORIGIN[1] + lift
        p.back.rotation = look.spin ? t * (0.12 + telegraph * 0.8) : Math.sin(t * 1.1) * 0.025 + telegraph * 0.05 * Math.sin(t * 9)
        const flap = (look.flap ?? 0) * Math.sin(t * (5 + telegraph * 7))
        setUnit(p.back, 1 + telegraph * 0.06 + breath * 0.008 + flap, 1 + telegraph * 0.06 - flap * 0.5)
      }
      this.top.x = shiver + hurt * 9 - strike * 14
      this.top.y = neck[1] - ORIGIN[1] - breath * 2.2 - telegraph * 6 + strike * 16 + jaw * 4 + lift - (look.gape ?? 0) * (jaw + telegraph * 0.7 + strike)
      this.top.rotation = lx * 0.05 + Math.sin(t * 0.8) * 0.02 + hurt * 0.14 - strike * 0.1 + Math.sin(t * 30) * jaw * 0.02
      this.top.setScale(1 + strike * 0.1)
      const shoulders = -breath * 1.6 + lift
      if (p.armL) {
        p.armL.y = art['armL']!.pivot[1] - ORIGIN[1] + shoulders
        p.armL.rotation = Math.sin(t * 1.2) * 0.03 + telegraph * 0.3 * k - strike * 0.75 * k + hurt * 0.1
      }
      if (p.armR) {
        p.armR.y = art['armR']!.pivot[1] - ORIGIN[1] + shoulders
        p.armR.rotation = Math.sin(t * 1.2 + 0.9) * 0.03 - telegraph * 0.16 * k + strike * 0.34 * k - hurt * 0.12
      }
      if (p.padL) p.padL.y = art['padL']!.pivot[1] - ORIGIN[1] + shoulders * 1.2
      if (p.padR) p.padR.y = art['padR']!.pivot[1] - ORIGIN[1] + shoulders * 1.2
      const blink = t % 4.1 < 0.12 ? 0 : 1
      for (const g of this.glints) {
        g.alpha = blink * (0.45 + telegraph * 0.55 + Math.sin(t * 3) * 0.08)
        setUnit(g, 0.8 + telegraph * 0.9)
      }
    }
  }
}

const ALL = ['back', 'body', 'head', 'hat', 'armR', 'armL', 'padL', 'padR'] as const
const NO_BACK_HAT = ['body', 'head', 'armR', 'armL', 'padL', 'padR'] as const
const NO_BACK = ['body', 'head', 'hat', 'armR', 'armL', 'padL', 'padR'] as const
const NO_HAT = ['back', 'body', 'head', 'armR', 'armL', 'padL', 'padR'] as const

export const HUMANS = {
  knight: human('knight', { pieces: ALL, eyes: { color: '#38D9FF', y: 120, gap: 14 }, mouth: [240, 150] }),
  merchant: human('merchant', { pieces: NO_BACK, eyes: { color: '#FFE08A', y: 118, gap: 15 }, mouth: [240, 156], swing: 0.8 }),
  keymaster: human('keymaster', { pieces: NO_BACK_HAT, eyes: { color: '#FF8A2C', y: 114, gap: 0 }, mouth: [240, 130] }),
  squatter: human('squatter', { pieces: NO_BACK, eyes: { color: '#5CFFE4', y: 123, gap: 19 }, mouth: [240, 152], swing: 1.2 }),
  forger: human('forger', { pieces: NO_BACK_HAT, eyes: { color: '#FF4D6D', y: 121, gap: 16 }, mouth: [240, 156] }),
  thief: human('thief', { pieces: NO_HAT, eyes: { color: '#FF4D6D', y: 116, gap: 17 }, mouth: [240, 140], swing: 1.2 }),
  counter: human('counter', { pieces: NO_BACK_HAT, eyes: { color: '#5CD0FF', y: 126, gap: 13 }, mouth: [240, 160], swing: 0.8 }),
  courier: human('courier', { pieces: ALL, eyes: { color: '#3CF2B0', y: 112, gap: 16 }, mouth: [200, 180] }),
  echo: human('echo', { pieces: ALL, eyes: { color: '#5CFFD0', y: 119, gap: 17 }, mouth: [240, 160], spin: true, float: 5 }),
  clock: human('clock', { pieces: NO_BACK, eyes: { color: '#FF5A3A', y: 103, gap: 18 }, mouth: [240, 140] }),
  mimic: human('mimic', { pieces: ['body', 'head', 'armR', 'armL'], eyes: { color: '#FFC21E', y: 152, gap: 50 }, mouth: [240, 214], swing: 0.7, gape: 9 }),
  ice: human('ice', { pieces: NO_BACK, eyes: { color: '#FF8A2C', y: 120, gap: 18 }, mouth: [240, 156], swing: 1.1 }),
  judge: human('judge', { pieces: NO_BACK, eyes: { color: '#FF5F6A', y: 122, gap: 15 }, mouth: [240, 154], swing: 1.2 }),
  scribe: human('scribe', { pieces: NO_BACK_HAT, eyes: { color: '#6FC8FF', y: 117, gap: 16 }, mouth: [240, 150] }),
  king: human('king', { pieces: ALL, eyes: { color: '#3CF2B0', y: 127, gap: 15 }, mouth: [240, 158] }),
  lamp: human('lamp', { pieces: NO_BACK, eyes: { color: '#FF6A7A', y: 67, gap: 8 }, mouth: [240, 120] }),
  ghost: human('ghost', { pieces: NO_HAT, eyes: { color: '#FF7A2A', y: 115, gap: 11 }, mouth: [240, 142], float: 7, swing: 1.1 }),
  tailor: human('tailor', { pieces: NO_BACK, eyes: { color: '#FF7BD5', y: 122, gap: 15 }, mouth: [240, 152], swing: 1.2 }),
  bat: human('bat', { pieces: ['back', 'body', 'head', 'hat', 'armR', 'armL'], eyes: { color: '#FF4FA8', y: 111, gap: 20 }, mouth: [240, 156], float: 8, flap: 0.09 }),
  octopus: human('octopus', { pieces: ['back', 'body', 'head', 'hat', 'armR', 'armL'], eyes: { color: '#FFB020', y: 194, gap: 38 }, mouth: [240, 246], swing: 0.6, float: 2 }),
}
