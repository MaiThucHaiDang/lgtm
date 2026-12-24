/** Bàn trộn: nhạc và tiếng động đi hai đường riêng, chung một chút vang và một bộ nén chống vỡ tiếng. */
export class Mixer {
  readonly ctx = new AudioContext({ latencyHint: 'interactive' })
  readonly music = this.ctx.createGain()
  readonly sfx = this.ctx.createGain()
  readonly echo = this.ctx.createGain()
  private readonly noiseBuffer: AudioBuffer

  constructor() {
    const { ctx } = this
    const out = ctx.createDynamicsCompressor()
    out.threshold.value = -14
    out.ratio.value = 5
    out.connect(ctx.destination)
    this.music.connect(out)
    this.sfx.connect(out)

    const seconds = 2.2
    const impulse = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = impulse.getChannelData(c)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2
    }
    const reverb = ctx.createConvolver()
    reverb.buffer = impulse
    this.echo.gain.value = 0.32
    this.echo.connect(reverb).connect(out)

    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const n = this.noiseBuffer.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
  }

  setVolumes(music: number, sfx: number) {
    const t = this.ctx.currentTime
    this.music.gain.setTargetAtTime(music * 0.9, t, 0.08)
    this.sfx.gain.setTargetAtTime(sfx * 0.85, t, 0.03)
  }

  /** Một nốt: dao động có vỏ âm lượng, có thể trượt cao độ và lọc. */
  tone(o: {
    f: number; to?: number; at?: number; dur: number; type?: OscillatorType; vol?: number; attack?: number
    cut?: number; cutTo?: number; q?: number; detune?: number; bus?: AudioNode; wet?: number; pan?: number
  }) {
    const { ctx } = this
    const t = o.at ?? ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = o.type ?? 'sine'
    osc.detune.value = o.detune ?? 0
    osc.frequency.setValueAtTime(o.f, t)
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + o.dur)
    this.shape(osc, t, o)
    osc.start(t)
    osc.stop(t + o.dur + 0.05)
  }

  noise(o: { at?: number; dur: number; vol?: number; attack?: number; cut?: number; cutTo?: number; q?: number; filter?: BiquadFilterType; bus?: AudioNode; wet?: number; pan?: number }) {
    const { ctx } = this
    const t = o.at ?? ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer
    src.loop = true
    this.shape(src, t, { cut: 2000, ...o })
    src.start(t, Math.random() * 0.8)
    src.stop(t + o.dur + 0.05)
  }

  private shape(
    source: AudioNode, t: number,
    o: { dur: number; vol?: number; attack?: number; cut?: number; cutTo?: number; q?: number; filter?: BiquadFilterType; bus?: AudioNode; wet?: number; pan?: number },
  ) {
    const { ctx } = this
    const g = ctx.createGain()
    const attack = o.attack ?? 0.004
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(o.vol ?? 0.2, t + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.01, o.dur))
    let node = source
    if (o.cut) {
      const f = ctx.createBiquadFilter()
      f.type = o.filter ?? 'lowpass'
      f.Q.value = o.q ?? 0.8
      f.frequency.setValueAtTime(o.cut, t)
      if (o.cutTo) f.frequency.exponentialRampToValueAtTime(o.cutTo, t + o.dur)
      node = node.connect(f)
    }
    node.connect(g)
    let tail: AudioNode = g
    if (o.pan) {
      const p = ctx.createStereoPanner()
      p.pan.value = o.pan
      tail = g.connect(p)
    }
    tail.connect(o.bus ?? this.sfx)
    if (o.wet) {
      const w = ctx.createGain()
      w.gain.value = o.wet
      tail.connect(w).connect(this.echo)
    }
  }
}
