/** Thứ bay quanh quả cầu đòn, theo kiểu câu: nhìn đòn là biết sắp phải làm gì. Hai bản 2D và 3D dùng chung. */
export const ORBIT: Readonly<Record<string, { glyphs: readonly string[]; color: string }>> = {
  parry: { glyphs: ['?', '!', '?'], color: '#ffd0d8' },
  trace: { glyphs: ['0', '1', '{', '}', ';'], color: '#a9ffe4' },
  spot: { glyphs: ['+', '-', '+', '-'], color: '#ffc857' },
  forge: { glyphs: ['[ ]', '=', '( )', '=>'], color: '#9fc6ff' },
  order: { glyphs: ['1', '2', '3', '4'], color: '#ffb48a' },
  oral: { glyphs: ['“', '…', '”'], color: '#ffffff' },
}
/** Góc và độ cao của ký tự thứ `i` trên `n`: vòng nghiêng, quay nhanh dần khi đòn tới gần. */
export const orbitAt = (i: number, n: number, t: number, tension: number) => {
  const a = (i / n) * Math.PI * 2 + t * (1.6 + tension * 3.2)
  return { x: Math.cos(a), y: Math.sin(a) * 0.38 + Math.cos(a) * 0.22, z: Math.sin(a) }
}
