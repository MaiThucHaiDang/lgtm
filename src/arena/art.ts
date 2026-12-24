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
