import type { Mixer } from './mixer'

const vary = (n: number, by = 0.04) => n * (1 + (Math.random() * 2 - 1) * by)
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27]
const note = (step: number, base = 392) => base * 2 ** (PENTA[Math.min(step, PENTA.length - 1)]! / 12)

/** Mỗi tiếng tự sinh, mỗi lần phát lệch đi một chút cho đỡ nhàm. `n` là combo hoặc thứ tự bước. */
export const sfx = {
  tap: (m: Mixer) => m.tone({ f: vary(880), to: 620, dur: 0.06, type: 'triangle', vol: 0.12 }),
  pick: (m: Mixer, n = 0) => {
    m.tone({ f: note(n % 6, 523), dur: 0.12, type: 'triangle', vol: 0.16 })
    m.noise({ dur: 0.03, vol: 0.08, cut: 5000, filter: 'highpass' })
  },
  drop: (m: Mixer) => m.tone({ f: vary(300), to: 180, dur: 0.09, type: 'triangle', vol: 0.16 }),
  hint: (m: Mixer) => [0, 1, 2].forEach((i) => m.tone({ f: note(i * 2, 587), at: m.ctx.currentTime + i * 0.07, dur: 0.35, vol: 0.1, wet: 0.5 })),
  telegraph: (m: Mixer) => {
    m.tone({ f: vary(110), to: 165, dur: 0.42, type: 'sawtooth', vol: 0.09, cut: 500, cutTo: 1600, q: 5, wet: 0.2 })
    m.tone({ f: vary(660), to: 590, dur: 0.16, type: 'square', vol: 0.025, cut: 2200 })
  },
  swing: (m: Mixer) => m.noise({ dur: 0.16, vol: 0.2, cut: 700, cutTo: 4200, filter: 'bandpass', q: 1.4 }),
  parry: (m: Mixer) => {
    for (const [f, v] of [[1480, 0.12], [2217, 0.07], [3322, 0.04]] as const) m.tone({ f: vary(f, 0.02), dur: 0.32, type: 'triangle', vol: v, wet: 0.4 })
    m.noise({ dur: 0.05, vol: 0.2, cut: 6000, filter: 'highpass' })
  },
  hit: (m: Mixer, combo = 1) => {
    m.tone({ f: vary(190), to: 46, dur: 0.2, vol: 0.5 })
    m.noise({ dur: 0.1, vol: 0.26, cut: 2600, cutTo: 500 })
    m.tone({ f: note(combo), dur: 0.36, type: 'triangle', vol: 0.18, wet: 0.35 })
    m.tone({ f: note(combo) * 1.5, at: m.ctx.currentTime + 0.05, dur: 0.3, type: 'sine', vol: 0.1, wet: 0.35 })
  },
  crit: (m: Mixer, combo = 1) => {
    sfx.hit(m, combo)
    m.tone({ f: 82, to: 34, dur: 0.42, vol: 0.55 })
    const t = m.ctx.currentTime
    ;[0, 1, 2, 3].forEach((i) => m.tone({ f: note(combo + i, 784), at: t + 0.04 + i * 0.045, dur: 0.3, type: 'triangle', vol: 0.11, wet: 0.5 }))
    m.noise({ dur: 0.35, vol: 0.14, cut: 7000, cutTo: 2500, filter: 'bandpass', wet: 0.4 })
  },
  launch: (m: Mixer) => m.tone({ f: 420, to: 90, dur: 0.22, type: 'sawtooth', vol: 0.12, cut: 1800, cutTo: 300 }),
  hurt: (m: Mixer) => {
    m.tone({ f: 130, to: 38, dur: 0.55, type: 'sawtooth', vol: 0.34, cut: 900, cutTo: 120 })
    m.tone({ f: vary(233), to: 110, dur: 0.4, type: 'square', vol: 0.09, cut: 1000 })
    m.tone({ f: vary(247), to: 116, dur: 0.4, type: 'square', vol: 0.09, cut: 1000 })
    m.noise({ dur: 0.24, vol: 0.34, cut: 1500, cutTo: 200 })
  },
  step: (m: Mixer, n = 0) => m.tone({ f: note(n, 466), dur: 0.16, type: 'square', vol: 0.07, cut: 2600, wet: 0.2 }),
  boom: (m: Mixer) => {
    m.noise({ dur: 0.5, vol: 0.4, cut: 1400, cutTo: 90, wet: 0.3 })
    m.tone({ f: 120, to: 30, dur: 0.5, vol: 0.45 })
  },
  rumble: (m: Mixer) => {
    m.noise({ dur: 1.5, attack: 0.5, vol: 0.3, cut: 160, cutTo: 420, wet: 0.3 })
    m.tone({ f: 38, to: 58, dur: 1.4, attack: 0.4, type: 'sawtooth', vol: 0.2, cut: 180 })
  },
  roar: (m: Mixer) => {
    for (const d of [-22, 0, 19]) m.tone({ f: vary(94), to: 52, dur: 0.95, attack: 0.06, type: 'sawtooth', detune: d * 4, vol: 0.13, cut: 1300, cutTo: 240, q: 4, wet: 0.45 })
    m.noise({ dur: 0.8, attack: 0.05, vol: 0.2, cut: 900, cutTo: 260, filter: 'bandpass', q: 2.4, wet: 0.4 })
  },
  break: (m: Mixer) => {
    sfx.boom(m)
    const t = m.ctx.currentTime
    for (let i = 0; i < 9; i++) m.tone({ f: vary(2600, 0.5), at: t + Math.random() * 0.4, dur: 0.2, type: 'triangle', vol: 0.06, wet: 0.5, pan: Math.random() * 1.6 - 0.8 })
  },
  slam: (m: Mixer) => sfx.stamp(m),
  meter: (m: Mixer) => [0, 2, 4, 7].forEach((i, k) => m.tone({ f: note(i, 392), at: m.ctx.currentTime + k * 0.07, dur: 0.5, type: 'sawtooth', vol: 0.07, cut: 2400, wet: 0.4 })),
  key: (m: Mixer, n = 0) => m.tone({ f: note(n % 10, 440), dur: 0.09, type: 'square', vol: 0.07, cut: 3000 }),
  miss: (m: Mixer) => m.tone({ f: 150, to: 110, dur: 0.14, type: 'square', vol: 0.09, cut: 700 }),
  death: (m: Mixer) => {
    sfx.break(m)
    m.tone({ f: 330, to: 26, dur: 1.8, type: 'sawtooth', vol: 0.2, cut: 2200, cutTo: 80, wet: 0.5 })
    m.noise({ dur: 1.9, vol: 0.24, cut: 3200, cutTo: 120, wet: 0.5 })
  },
  assemble: (m: Mixer) => {
    const t = m.ctx.currentTime
    for (let i = 0; i < 12; i++) m.tone({ f: note(i % 12, 523), at: t + i * 0.045, dur: 0.14, type: 'triangle', vol: 0.07, wet: 0.4 })
  },
  stamp: (m: Mixer) => {
    m.tone({ f: 150, to: 32, dur: 0.42, vol: 0.7 })
    m.noise({ dur: 0.14, vol: 0.5, cut: 1900, cutTo: 200 })
    m.noise({ dur: 0.7, at: m.ctx.currentTime + 0.04, vol: 0.06, cut: 5000, wet: 0.6 })
  },
  star: (m: Mixer, n = 0) => {
    for (const k of [1, 1.5, 2]) m.tone({ f: note(n * 2 + 3, 523) * k, dur: 0.7, type: 'triangle', vol: 0.1 / k, wet: 0.6 })
  },
  coin: (m: Mixer) => {
    m.tone({ f: vary(1318, 0.02), dur: 0.07, type: 'square', vol: 0.05 })
    m.tone({ f: vary(1760, 0.02), at: m.ctx.currentTime + 0.06, dur: 0.22, type: 'square', vol: 0.05, wet: 0.2 })
  },
  win: (m: Mixer) => {
    const t = m.ctx.currentTime
    ;[[0, 0], [4, 0.12], [7, 0.24], [12, 0.36], [16, 0.54]].forEach(([s, d]) => {
      for (const o of [1, 0.5]) m.tone({ f: 523 * o * 2 ** (s! / 12), at: t + d!, dur: 0.8, type: 'triangle', vol: 0.12, wet: 0.5 })
    })
  },
  lose: (m: Mixer) => {
    const t = m.ctx.currentTime
    ;[0, -3, -5, -10].forEach((s, i) => m.tone({ f: 262 * 2 ** (s / 12), at: t + i * 0.24, dur: 0.6, type: 'triangle', vol: 0.15, wet: 0.5 }))
  },
} satisfies Record<string, (m: Mixer, n?: number) => void>

export type SfxName = keyof typeof sfx
