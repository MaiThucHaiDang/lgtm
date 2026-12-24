import type { FlawKind, SpecCase } from '../content/specs'

/** Kết quả vòng gạch: trúng, sót, gạch oan. */
export function markLines(spec: SpecCase, picked: ReadonlySet<number>) {
  const flawed = spec.lines.flatMap((l, i) => (l.flaw ? [i] : []))
  return {
    hit: flawed.filter((i) => picked.has(i)),
    missed: flawed.filter((i) => !picked.has(i)),
    false: [...picked].filter((i) => !spec.lines[i]?.flaw),
  }
}

export interface Result { picked: ReadonlySet<number>; kinds: Readonly<Record<number, FlawKind>>; rewrites: readonly number[] }

/** Thang 10: tìm chỗ hở 4 điểm (gạch oan bị trừ), gọi tên 2 điểm, viết lại 4 điểm. */
export function critiqueScore(spec: SpecCase, r: Result): number {
  const m = markLines(spec, r.picked)
  const flawed = m.hit.length + m.missed.length
  const find = Math.max(0, m.hit.length - m.false.length * 0.5) / flawed
  const name = Object.entries(r.kinds).filter(([i, k]) => spec.lines[+i]?.flaw?.kind === k).length / flawed
  const write = r.rewrites.length === 0 ? 0 : r.rewrites.reduce((a, b) => a + b, 0) / (r.rewrites.length * 3)
  return Math.round((find * 4 + name * 2 + write * 4) * 10) / 10
}
