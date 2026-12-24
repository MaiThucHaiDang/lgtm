import type { World } from '../content/schema'
import type { Mixer } from './mixer'

interface Song {
  bpm: number
  root: number // Hz của nốt gốc, quãng trầm
  chords: number[][] // mỗi ô nhịp một hợp âm, tính bằng nửa cung
  arp: (number | null)[] // thứ tự nốt trong hợp âm cho 16 bước
  lead: (number | null)[] // giai điệu 32 bước, chỉ vang ở cường độ cao
  arpType: OscillatorType
  padCut: number
  swing: number
}

const _ = null
const songs: Record<World['scene'] | 'menu', Song> = {
  // Lâu đài: La thứ hoà thanh, như đàn organ và hộp nhạc.
  castle: {
    bpm: 104, root: 110, chords: [[0, 3, 7, 12], [-4, 0, 3, 8], [-7, -4, 0, 5], [-5, -1, 2, 7]], arp: [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2],
    lead: [24, _, _, 23, 24, _, 19, _, 20, _, _, 19, 15, _, _, _, 17, _, _, 15, 17, _, 12, _, 14, _, 11, _, 14, _, 19, _], arpType: 'triangle', padCut: 900, swing: 0,
  },
  // Lò phản ứng: Rê thứ, máy móc, dồn dập.
  reactor: {
    bpm: 122, root: 73.4, chords: [[0, 3, 7, 10], [0, 3, 7, 10], [-4, 0, 3, 8], [-2, 2, 5, 10]], arp: [0, 0, 3, 0, 1, 0, 2, 0, 0, 0, 3, 1, 2, 0, 1, 3],
    lead: [24, _, 24, _, 27, _, 24, _, 22, _, _, 19, _, _, 22, _, 20, _, 20, _, 24, _, 20, _, 22, _, 26, _, 29, _, _, _], arpType: 'square', padCut: 700, swing: 0.02,
  },
  // Hang ngầm: Đô thăng thứ, nhỏ giọt, u ám.
  cavern: {
    bpm: 92, root: 69.3, chords: [[0, 3, 7, 14], [1, 5, 8, 13], [-4, 0, 3, 10], [-2, 1, 5, 7]], arp: [3, _, 1, 2, _, 3, _, 1, 2, _, 3, _, 0, 2, _, 1],
    lead: [_, 26, _, _, 24, _, _, 27, _, _, 25, _, _, _, 20, _, _, 22, _, _, 24, _, 19, _, _, 25, _, _, 22, _, _, _], arpType: 'sine', padCut: 600, swing: 0.05,
  },
  menu: {
    bpm: 84, root: 98, chords: [[0, 3, 7, 14], [-4, 0, 3, 10], [-7, -2, 2, 5], [-5, 0, 2, 7]], arp: [0, _, 2, _, 1, _, 3, _, 2, _, 1, _, 3, _, 2, _],
    lead: Array.from({ length: 32 }, () => null), arpType: 'triangle', padCut: 800, swing: 0,
  },
}

/** Nhạc nền chồng lớp: 0 chỉ có nền êm, 1 thêm trống và bass, 2 thêm hi-hat và arp dày, 3 thêm giai điệu. */
export class Music {
  private song: Song | null = null
  private name = ''
  private step = 0
  private nextTime = 0
  private timer = 0
  intensity = 0

  constructor(private readonly m: Mixer) {}

  play(name: keyof typeof songs) {
    if (this.name === name) return
    this.stop()
    this.name = name
    this.song = songs[name]
    this.step = 0
    this.nextTime = this.m.ctx.currentTime + 0.08
    this.timer = window.setInterval(() => this.schedule(), 60)
  }

  stop() {
    window.clearInterval(this.timer)
    this.name = ''
    this.song = null
  }

  private schedule() {
    const { ctx } = this.m
    if (!this.song || ctx.state !== 'running') return
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05
    while (this.nextTime < ctx.currentTime + 0.22) {
      this.beat(this.song, this.step, this.nextTime)
      this.nextTime += 60 / this.song.bpm / 4
      this.step = (this.step + 1) % 64
    }
  }

  private beat(s: Song, step: number, t0: number) {
    const { m } = this
    const bus = m.music
    const k = step % 16
    const chord = s.chords[Math.floor(step / 16)]!
    const at = t0 + (k % 2 ? s.swing : 0)
    const hz = (semi: number, oct = 0) => s.root * 2 ** (semi / 12 + oct)
    const bar = (60 / s.bpm) * 4

    if (k === 0) for (const [i, n] of chord.entries()) {
      m.tone({ f: hz(n, 1), at, dur: bar * 1.15, attack: 0.5, type: 'sawtooth', detune: i % 2 ? 7 : -7, vol: 0.045, cut: s.padCut, cutTo: s.padCut * 1.7, bus, wet: 0.5, pan: (i - 1.5) * 0.35 })
    }
    const idx = s.arp[k]
    if (idx !== null && idx !== undefined && (this.intensity >= 1 || k % 4 === 0)) {
      m.tone({ f: hz(chord[idx]!, this.intensity >= 2 ? 3 : 2), at, dur: 0.22, type: s.arpType, vol: s.arpType === 'square' ? 0.03 : 0.07, cut: 2600, bus, wet: 0.4, pan: k % 4 < 2 ? -0.35 : 0.35 })
    }
    if (this.intensity >= 1) {
      if (k % 8 === 0 || (this.intensity >= 2 && k === 10)) m.tone({ f: 130, to: 40, at, dur: 0.19, vol: 0.4, bus })
      if (k % 8 === 4) {
        m.noise({ at, dur: 0.13, vol: 0.13, cut: 3200, filter: 'bandpass', bus, wet: 0.2 })
        m.tone({ f: 210, to: 120, at, dur: 0.09, vol: 0.12, bus })
      }
      if (k % 4 === 0 || k % 8 === 3 || k === 14) m.tone({ f: hz(chord[0]!, k % 8 === 3 ? 1 : 0), at, dur: 0.24, type: 'sawtooth', vol: 0.16, cut: 420, cutTo: 160, q: 4, bus })
    }
    if (this.intensity >= 2 && k % 2 === 0) m.noise({ at, dur: k % 4 === 2 ? 0.09 : 0.03, vol: 0.05, cut: 8000, filter: 'highpass', bus })
    if (this.intensity >= 3) {
      const n = s.lead[step % 32]
      if (n !== null && n !== undefined) {
        m.tone({ f: hz(n, 1), at, dur: 0.34, type: 'square', vol: 0.045, cut: 2400, bus, wet: 0.5 })
        m.tone({ f: hz(n, 1), at, dur: 0.34, type: 'sawtooth', detune: 9, vol: 0.03, cut: 2000, bus, wet: 0.5 })
      }
    }
  }
}
export type SongName = keyof typeof songs
