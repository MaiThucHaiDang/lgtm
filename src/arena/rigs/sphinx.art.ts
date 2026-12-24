import { flip, neon, orb, type Part } from '../svg'

// Thân, cánh, mặt, cửa của Nhân Sư dựng bằng tools/art/sphinx.py. Ở đây chỉ còn đôi mắt, vì mắt phải tự sáng và tự liếc.
const CX = 240
export const GATE_COLORS = ['#FF4D6D', '#FFC857', '#6FA8FF'] as const

const eye: Part = {
  box: [196, 116, 48, 36],
  pivot: [220, 134],
  body: `<path d="M208 135Q218 127 233 135Q220 140 208 135Z" fill="#2A0418"/>` + neon('M209 135Q219 129 232 135Q220 139 209 135Z', '#FF3FA8', 0.8, { fill: '#FF77C4', blur: 3.4 }),
}
const pupil: Part = { box: [210, 124, 20, 20], pivot: [220, 134], body: orb(220, 134, 7, '#FFFFFF') }

export const eyes = { eyeL: eye, eyeR: flip(eye, CX), pupilL: pupil, pupilR: flip(pupil, CX) }
