import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-05'
import { run, runLevel } from './dom-tiny'

// Trang mẫu và các hàm mà đề coi như đã có.
const BEFORE = [
  '<ul><li>Áo <button class="add"><b>+</b></button><button class="xoa"><i>x</i></button></li><li>Mũ <button class="add"><b>+</b></button></li></ul>',
  '<form><input name="q"></form><p>Hi</p>',
  "const ul = document.querySelector('ul'), f = document.querySelector('form'), o = document.querySelector('input'), b = document.querySelector('p');",
  "const them = () => console.log('thêm'), bat = them, hien = (x) => console.log('lọc ' + x);",
]
// Khách làm gì sau khi code trong đề đã chạy.
const LATE = [
  "const li = document.createElement('li'), n2 = document.createElement('button');",
  "n2.className = 'add'; li.append(n2); ul.append(li);",
  "document.querySelector('.add b').click(); n2.click(); ul.click();",
]
const TYPE = ["for (const x of ['c', 'ca']) { o.value = x; o.dispatchEvent(new Event('input')); }"]
const ENTER = ["o.value = 'cap'; f.requestSubmit();"]
const AFTER: Record<string, string[]> = {
  s5e: ['b.click(); b.click();'], s5f: ENTER, s6c: ENTER, s6d: ["document.querySelector('.xoa i').click(); console.log('trật'); ul.click();"],
  p2a: LATE, p2b: TYPE, p2c: ENTER, p2f: ENTER, p2g: TYPE,
  p2d: ["document.querySelector('.xoa i').click(); console.log(ul.children.length);"],
  p2e: ["document.querySelector('.xoa i').click(); console.log(ul.children.length); ul.click();"],
  p2h: ["for (const n of document.querySelectorAll('.add')) n.click();"],
  p3a: LATE, p3b: ENTER, p3c: ['b.click();'],
  p3d: ["ul.click(); document.querySelector('.xoa i').click(); console.log(ul.children.length);"],
}
const say = (code: string[], id: string) => {
  const key = id.slice(6)
  const before = BEFORE.map((l) => (key === 's5f' || key === 's6c' ? l.replace("hien = (x)", "loc = () => console.log('lọc'), hien = (x)") : l))
  const { out, page } = run([...before, ...code, ...AFTER[key]!])
  return [...out, ...page.visits].join(', ')
}

runLevel(level, {
  '04-05-s5e': ['Hi', 'Hi, Hi'],
  '04-05-s6c': ['lọc, ?q=cap', 'lọc'],
  '04-05-p2a': ['thêm', 'thêm, thêm'],
  '04-05-p2b': ['lọc ', 'lọc c, lọc ca'],
  '04-05-p2c': ['lọc cap, ?q=cap', 'lọc cap'],
  '04-05-p2d': ['2', '1'],
  '04-05-p2e': ['1, TypeError', '1'],
  '04-05-p2f': ['lọc cap, ?q=cap', 'lọc cap'],
  '04-05-p2g': ['', 'lọc c, lọc ca'],
  '04-05-p2h': ['thêm', 'thêm, thêm'],
}, {
  '04-05-s5f': 'lọc', '04-05-s6d': 'xoá, trật', '04-05-p3a': 'thêm, thêm', '04-05-p3b': 'lọc cap', '04-05-p3c': 'sẵn sàng, chào, chào', '04-05-p3d': '1',
}, say)

describe('4.5 câu hỏi nhanh', () => {
  test('m2 thứ tự nổi: button, li, ul, body', () => {
    const { out } = run(['<ul><li><button>Add</button></li></ul>', "for (const t of ['body', 'ul', 'button', 'li']) document.querySelector(t).addEventListener('click', () => console.log(t));", "document.querySelector('button').click();"])
    expect(out).toEqual(['button', 'li', 'ul', 'body'])
  })
  test('m3 chỉ loc() chạy sớm rồi im', () => {
    const tried = (arg: string) => run(['<input>', "const o = document.querySelector('input'), loc = () => console.log('lọc');", `o.addEventListener('input', ${arg});`, "console.log('gõ'); o.dispatchEvent(new Event('input'));"]).out.join(' ')
    expect([tried('loc()'), tried('loc'), tried('() => loc()')]).toEqual(['lọc gõ', 'gõ lọc', 'gõ lọc'])
  })
  test('stopPropagation không giữ được trang', () => {
    const { page } = run(['<form><input name="q" value="cap"></form>', "const f = document.querySelector('form');", "f.addEventListener('submit', (e) => e.stopPropagation()); f.requestSubmit();"])
    expect(page.visits).toEqual(['?q=cap'])
  })
})
