/** Đồng hồ của sân khấu 3D: tween, hẹn giờ, dừng hình và quay chậm đều bóp chung một dòng thời gian. */
type Ease = (t: number) => number
export const ease = {
  linear: (t: number) => t,
  in: (t: number) => t * t,
  out: (t: number) => 1 - (1 - t) ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  quartIn: (t: number) => t ** 4,
  backIn: (t: number) => 2.7 * t ** 3 - 1.7 * t * t,
  backOut: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  sine: (t: number) => (1 - Math.cos(Math.PI * t)) / 2,
} satisfies Record<string, Ease>

interface Job { t: number; ms: number; delay: number; step: (k: number) => void; done: () => void }
export interface TweenOptions { ease?: Ease; delay?: number; /** Tới đích, đứng lại chừng này rồi quay về. */ back?: number }

export class Clock {
  private jobs: Job[] = []
  private freeze = 0
  private slowLeft = 0
  /** Giây của sân khấu, đã tính quay chậm. */
  t = 0

  hold(ms: number) { this.freeze = Math.max(this.freeze, ms) }
  slow(ms: number) { this.slowLeft = Math.max(this.slowLeft, ms) }

  /** Trả về số giây sân khấu vừa trôi qua. */
  tick(realMs: number): number {
    const real = Math.min(realMs, 50)
    this.freeze = Math.max(0, this.freeze - real)
    this.slowLeft = Math.max(0, this.slowLeft - real)
    const dt = real * (this.freeze > 0 ? 0.02 : this.slowLeft > 0 ? 0.35 : 1)
    this.t += dt / 1000
    // Việc mới thêm trong lúc chạy thì để khung sau.
    for (const j of this.jobs.slice()) {
      if (j.delay > 0) { j.delay -= dt; if (j.delay > 0) continue }
      j.t = Math.min(j.ms, j.t + dt)
      j.step(j.ms === 0 ? 1 : j.t / j.ms)
      if (j.t >= j.ms) { this.jobs.splice(this.jobs.indexOf(j), 1); j.done() }
    }
    return dt / 1000
  }

  run(ms: number, step: (k: number) => void, delay = 0): Promise<void> {
    return new Promise((done) => this.jobs.push({ t: 0, ms, delay, step, done }))
  }
  wait = (ms: number) => this.run(ms, () => {})
  after(ms: number, then: () => void) { void this.wait(ms).then(then) }

  /** Ai đang giữ từng thuộc tính, và khi xong nó phải nằm ở đâu. */
  private readonly held = new WeakMap<object, Map<PropertyKey, { by: object; home: number }>>()
  /**
   * Chỉ các thuộc tính số. Giá trị đầu lấy lúc bắt đầu chạy, để tween sau nối tiếp tween trước.
   * Tween mới giành luôn thuộc tính của tween cũ; tween có `back` thì về đúng chỗ nghỉ, không về chỗ nó bị chen ngang.
   */
  tween<T extends object>(target: T, to: { [K in keyof T]?: number }, ms: number, o: TweenOptions = {}): Promise<void> {
    const keys = Object.keys(to) as (keyof T)[]
    const obj = target as Record<keyof T, number>
    const me = {}
    let held = this.held.get(target)
    if (!held) this.held.set(target, (held = new Map()))
    const owners = held
    let from: number[] | null = null
    let home: number[] = []
    const f = o.ease ?? ease.out
    const go = (k: number, leaving: boolean) => {
      if (!from) {
        from = keys.map((key) => obj[key])
        home = keys.map((key, i) => (o.back === undefined ? to[key]! : owners.get(key)?.home ?? from![i]!))
        keys.forEach((key, i) => owners.set(key, { by: me, home: home[i]! }))
      }
      keys.forEach((key, i) => {
        if (owners.get(key)?.by !== me) return
        const base = leaving ? home[i]! : from![i]!
        obj[key] = base + (to[key]! - base) * k
      })
    }
    const free = () => { for (const key of keys) if (owners.get(key)?.by === me) owners.delete(key) }
    if (o.back === undefined) return this.run(ms, (k) => go(f(k), false), o.delay).then(free)
    const all = ms * 2 + o.back
    return this.run(all, (k) => { const now = k * all; if (now < ms) go(f(now / ms), false); else if (now < ms + o.back!) go(1, true); else go(1 - f((now - ms - o.back!) / ms), true) }, o.delay).then(free)
  }
  clear() { this.jobs = [] }
}
