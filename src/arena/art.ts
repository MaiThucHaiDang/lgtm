import type { Box, Part, Pt } from './svg'

// Hình dựng 3D bằng Blender (tools/art), mỗi mảnh rig một tấm webp nền trong suốt.
const files = import.meta.glob<string>('./art/**/*.webp', { eager: true, query: '?url', import: 'default' })
const sheets = import.meta.glob<Record<string, { box: Box; pivot: Pt }>>('./art/*/parts.json', { eager: true, import: 'default' })

/** Mọi mảnh của một rig. Ảnh chỉ tải khi màn cần tới. */
export function rendered<K extends string>(rig: string, names: readonly K[]): Record<K, Part> {
  const sheet = sheets[`./art/${rig}/parts.json`]
  return Object.fromEntries(
    names.map((name) => {
      const src = files[`./art/${rig}/${name}.webp`]
      const info = sheet?.[name]
      if (!src || !info) throw new Error(`thiếu hình ${rig}/${name}`)
      return [name, { ...info, body: '', src }]
    }),
  ) as Record<K, Part>
}

export type HeroPart = 'back' | 'scarf' | 'cloak' | 'stamp' | 'hood'
/**
 * Các mảnh của nhân vật khi mặc một bộ. Bộ nào không dựng riêng mảnh nào thì mượn mảnh mặc định,
 * trừ khăn: bộ không có khăn là cố ý để cổ trống.
 */
export function heroParts(suit: string | null): Partial<Record<HeroPart, Part & { src: string; own: boolean }>> {
  const out: Partial<Record<HeroPart, Part & { src: string; own: boolean }>> = {}
  for (const name of ['back', 'scarf', 'cloak', 'stamp', 'hood'] as const) {
    const mine = suit ? sheets[`./art/suit-${suit}/parts.json`]?.[name] : undefined
    const info = mine ?? (suit && name === 'scarf' ? undefined : sheets['./art/player/parts.json']?.[name])
    const src = files[`./art/${mine ? `suit-${suit}` : 'player'}/${name}.webp`]
    if (info && src) out[name] = { ...info, body: '', src, own: !!mine }
  }
  return out
}
