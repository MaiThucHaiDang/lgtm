import { expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-02'
import { Page, questionsOf, runLevel, type El } from './dom-tiny'

const pageOf = (code: string[]) => new Page(code.filter((l) => !l.trim().startsWith('//')).join(' '))
const label = (e: El) => e.textContent.trim()

/** Bảng của slide §9: Tab dừng ở đâu, Enter làm gì, nút trong form thì sao. */
const canTab = (e: El) => (e.tag === 'button' || e.tag === 'input' ? !e.disabled : e.tag === 'a' && e.getAttribute('href') !== null)
function press(code: string[]) {
  const page = pageOf(code)
  const last = code.at(-1)!
  const out: string[] = []
  const hit = (e: El) => {
    if (e.disabled) return
    out.push(label(e))
    if (e.tag === 'button' && e.type === 'submit' && e.closest('form')) out.push('gửi form')
  }
  if (last.startsWith('// bấm chuột vào ')) {
    const name = last.slice(17)
    const e = page.querySelectorAll('div, button, a').find((x) => label(x) === name)!
    if (e.tag === 'button' || e.getAttribute('onclick')) hit(e)
  } else {
    const stops = page.querySelectorAll('button, input, a').filter(canTab)
    let at = -1
    for (const key of last.replace('// nhấn: ', '').split(', ')) {
      const e = stops[at]
      if (key === 'Tab') at++
      else if (key === 'Enter' && e?.tag === 'input') { if (e.closest('form')) out.push('gửi form') }
      else if (key === 'Enter' && e) hit(e)
    }
  }
  return out.join(', ') || 'Không có gì'
}

/** Soi trang như slide dặn: nút giả, cửa giả, ô không nhãn, sai loại, nút quên type. */
function audit(code: string[]) {
  const page = pageOf(code)
  const found: string[] = []
  const labels = page.querySelectorAll('label')
  for (const e of page.querySelectorAll('div, a, button, input, label')) {
    const on = e.getAttribute('onclick') ?? ''
    if (e.tag === 'div' && (e.classList.contains('button') || on)) found.push('nút giả')
    if (e.tag === 'a' && e.getAttribute('href') === '#') found.push('cửa giả')
    if (e.tag === 'button' && on.startsWith("sang(")) found.push('nút thay cửa')
    if (e.tag === 'button' && e.closest('form') && !e.getAttribute('type')) found.push('nút quên type')
    if (e.tag === 'input' && !e.closest('label') && !labels.some((l) => l.getAttribute('for') === e.id && e.id)) found.push('ô không nhãn')
    if (e.tag === 'input' && e.id === 'mail' && e.type !== 'email') found.push('sai loại')
  }
  return found.join(', ')
}

const say = (code: string[], id: string) => {
  const key = id.slice(6)
  const page = pageOf(code)
  const buttons = page.querySelectorAll('button')
  if (key === 's5e' || key === 'p3b') return buttons.map((x) => (x.disabled ? 'khoá' : x.type)).join(' ')
  if (key === 'p3a') return `${press([...code, '// nhấn: Tab, Enter'])} | ${buttons.map((x) => `${x.disabled} ${x.hidden}`).join()}`
  if (key === 's6d' || key === 'p3c') {
    const input = page.querySelector('input')
    if (!input?.id) return 'hỏng'
    const tied = page.querySelector('label')?.getAttribute('for') === input.id
    return `${tied} ${input.type} ${input.getAttribute('min')}`
  }
  return audit(code)
}

runLevel(level, {
  '04-02-s5d': ['ô không nhãn', ''],
  '04-02-s6c': ['cửa giả', ''],
  '04-02-p2a': ['nút giả', ''],
  '04-02-p2b': ['ô không nhãn', ''],
  '04-02-p2c': ['ô không nhãn', ''],
  '04-02-p2d': ['sai loại', ''],
  '04-02-p2e': ['nút quên type', ''],
  '04-02-p2f': ['cửa giả', ''],
  '04-02-p2g': ['nút thay cửa', ''],
  '04-02-p2h': ['nút giả', ''],
}, {
  '04-02-s5e': 'button submit', '04-02-s6d': 'true number null', '04-02-p3a': 'Xem áo | true false', '04-02-p3b': 'button submit', '04-02-p3c': 'true number 1',
}, say, press)

test('HTML trong đề viết đúng dạng thẻ', () => {
  for (const q of questionsOf(level)) if (q.kind === 'spot' || q.kind === 'trace') expect(pageOf(q.code!).body.children.length, q.id).toBeGreaterThan(0)
})
