import type { Mixer } from './mixer'
import index from './voice/index.json'

// Giọng đọc thu sẵn (tools/voice/make.py). Mỗi gói là một file dài; bảng ghi chỗ bắt đầu và độ dài từng tiếng.
type Table = Record<string, number[][]>
const PACKS = index as Record<string, Table>
const urls = import.meta.glob<string>('./voice/*.mp3', { eager: true, query: '?url', import: 'default' })
const buffers = new Map<string, Promise<AudioBuffer>>()

const VOICES = Object.keys(PACKS).filter((k) => k.startsWith('letters-'))
const packOf = (id: string) => Object.keys(PACKS).find((p) => !p.startsWith('letters-') && id in PACKS[p]!)

function load(m: Mixer, pack: string): Promise<AudioBuffer> {
  let b = buffers.get(pack)
  if (!b) {
    b = fetch(urls[`./voice/${pack}.mp3`]!).then((r) => r.arrayBuffer()).then((a) => m.ctx.decodeAudioData(a))
    // Tải hỏng (mất mạng) thì lần sau thử lại, đừng nhớ cái hỏng.
    b.catch(() => buffers.delete(pack))
    buffers.set(pack, b)
  }
  return b
}

export type Noise = 'none' | 'phone' | 'cafe'
export interface Speech {
  /** Giây, tính cả khoảng nghỉ. */
  seconds: number
  done: Promise<void>
  stop(): void
}

/** Đường tiếng: qua điện thoại thì mất trầm mất cao và hơi rè, trong quán thì có tiếng người ở nền. */
function channel(m: Mixer, noise: Noise): { input: AudioNode; close: (at: number) => void } {
  const { ctx } = m
  const out = ctx.createGain()
  out.gain.value = 1.5
  out.connect(m.sfx)
  if (noise !== 'phone') return { input: out, close: () => {} }
  const high = ctx.createBiquadFilter()
  high.type = 'highpass'
  high.frequency.value = 420
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 2900
  const drive = ctx.createWaveShaper()
  drive.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3.2) * 0.75)
  high.connect(low).connect(drive).connect(out)
  return { input: high, close: () => {} }
}

/** Đọc lần lượt các tiếng. `voice` cố định cho cả câu, để một người đọc trọn. */
export async function speak(m: Mixer, clips: string[], o: { gap?: number; slow?: boolean; noise?: Noise; seed?: number } = {}): Promise<Speech> {
  const { gap = 0.2, slow = false, noise = 'none', seed = Math.random() } = o
  const voice = VOICES[Math.floor(seed * VOICES.length)]!
  const jobs = clips.map((id) => {
    const pack = packOf(id) ?? voice
    const takes = PACKS[pack]![id] ?? []
    return { pack, take: takes[Math.floor(seed * 7919) % Math.max(1, takes.length)] as [number, number] }
  })
  const loaded = new Map(await Promise.all([...new Set(jobs.map((j) => j.pack))].map(async (p) => [p, await load(m, p)] as const)))
  const cafe = noise === 'cafe' ? await load(m, 'traps') : null
  const { ctx } = m
  const rate = slow ? 0.86 : 1
  const { input } = channel(m, noise)
  const start = ctx.currentTime + 0.08
  const nodes: AudioScheduledSourceNode[] = []
  let at = start + (cafe ? 0.35 : 0)
  for (const [i, { pack, take }] of jobs.entries()) {
    const src = ctx.createBufferSource()
    src.buffer = loaded.get(pack)!
    src.playbackRate.value = rate
    src.connect(input)
    src.start(at, take[0], take[1])
    nodes.push(src)
    // «double» dính liền với chữ sau nó.
    at += take[1] / rate + (clips[i] === 'double' ? 0.03 : slow ? gap + 0.28 : gap)
  }
  if (cafe) {
    // Tiếng rì rầm: vài đoạn nói phát ngược, bóp trầm, nhỏ hơn giọng chính nhiều.
    const murmur = ctx.createBiquadFilter()
    murmur.type = 'lowpass'
    murmur.frequency.value = 1500
    const soft = ctx.createGain()
    soft.gain.value = 0.13
    murmur.connect(soft).connect(m.sfx)
    for (let i = 0; i < 5; i++) {
      const src = ctx.createBufferSource()
      src.buffer = cafe
      src.loop = true
      src.playbackRate.value = 0.8 + i * 0.12
      src.connect(murmur)
      src.start(start - 0.05, (cafe.duration * ((seed * 13 + i * 0.21) % 1)) % cafe.duration)
      src.stop(at + 0.3)
      nodes.push(src)
    }
  }
  const seconds = at - ctx.currentTime
  let timer = 0
  let finish = () => {}
  const done = new Promise<void>((r) => {
    finish = r
    timer = window.setTimeout(r, seconds * 1000)
  })
  return {
    seconds, done,
    stop() {
      window.clearTimeout(timer)
      for (const n of nodes) try { n.stop() } catch { /* chưa kịp phát */ }
      finish()
    },
  }
}

/** Tải trước các gói một màn cần, để câu đầu không phải chờ. */
export const warm = (m: Mixer, ids: string[]) => void Promise.allSettled([...new Set(ids.map(packOf))].flatMap((p) => (p ? [load(m, p)] : VOICES.slice(0, 3).map((v) => load(m, v)))))
