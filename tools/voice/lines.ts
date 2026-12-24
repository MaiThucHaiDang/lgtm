/** In ra danh sách câu cần thu cho tools/voice/make.py. */
import { groups } from '../../src/content/english/lines'

const letters = [
  ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => ({ id: c.toLowerCase(), say: `${c}.` })),
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].map((w, i) => ({ id: String(i), say: `${w}.` })),
  { id: 'oh', say: 'oh.' }, { id: 'double', say: 'double.' }, { id: 'triple', say: 'triple.' },
]
console.log(JSON.stringify({ letters, ...Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.map(({ id, say }) => ({ id, say: /[.?!]$/.test(say) ? say : `${say}.` }))])) }))
