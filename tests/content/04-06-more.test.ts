import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-06'
import { run, runLevel } from './dom-tiny'

// Chuỗi thử kinh điển trong slide S04 §19. Trang trong test là DOM giả, không có gì để mất.
const PROBE = '<img src=x onerror=alert(1)>'
const BEFORE = [
  '<ul class="ds"><li>Áo <button class="an" data-gia="5000"><b>+</b></button></li><li>Mũ <button class="an" data-gia="5000">+</button></li></ul>',
  '<form><input name="q"></form><h2></h2><p></p><footer></footer>',
  "const $ = (s) => document.querySelector(s), ul = $('ul'), f = $('form'), o = $('input'), p = $('p'), s = p, nut = $('button'), chan = $('footer');",
  `const la = '${PROBE}', ten = la, loi = la, ds = [la], mon = [la], oTen = { value: la }, oLoi = { value: la }, tieuDe = $('h2'), noiDung = p;`,
]
const names = (code: string[]) => {
  // Code trong đề tự khai báo ten, loi thì bỏ bản có sẵn.
  const own = [...code.join('\n').matchAll(/^\s*const (\w+) =/gm)].map((m) => m[1])
  return BEFORE.map((l) => own.reduce<string>((t, n) => t.replace(new RegExp(` ${n} = (?=la|p|\\$)`), ` _${n} = `), l))
}
const SEND = ['o.value = la; f.requestSubmit(); console.log(p.textContent === la, p.textContent.endsWith(la));']
const AFTER: Record<string, string[]> = {
  s5d: ['console.log(p.children.length);'], s5e: ['console.log(ul.children.length, li.textContent === la);'],
  s6c: ['console.log(ul.children.length);'], s6d: SEND, p2a: [], p2b: ['console.log(ul.children.length);'],
  p2d: ['nut.click(); nut.click();'], p2g: ['o.value = la; f.requestSubmit(); console.log(p.children.length);'],
  p2h: ["$('.an b').click(); console.log($('li').hidden); ul.click();"],
  p3a: ['console.log(ul.children.length, li.textContent === la);'], p3b: SEND, p3c: ["$('.an b').click(); ul.click(); ul.children[1].children[0].click();"],
}
const say = (code: string[], id: string) => {
  const key = id.slice(6)
  if (key === 'p2f') return run(code).page.querySelectorAll('div').length ? 'nút giả' : ''
  if (!AFTER[key]) return run(code).out.join(', ')
  const start = key === 's5d' ? ['o.value = la;'] : []
  const { out, page } = run([...names(code), ...start, ...code, ...AFTER[key]])
  return [...out, ...page.visits.map(() => 'tải lại')].join(', ')
}

runLevel(level, {
  '04-06-s5d': ['1, alert 1', '0'],
  '04-06-s6c': ['1, alert 1', '1'],
  '04-06-p2a': ['alert 1', ''],
  '04-06-p2b': ['1, alert 1', '1'],
  '04-06-p2c': ['NaN', '1'],
  '04-06-p2d': ['đăng', 'đăng, đăng'],
  '04-06-p2e': ['TypeError', 'Đã đăng'],
  '04-06-p2f': ['nút giả', ''],
  '04-06-p2g': ['1, alert 1', '0'],
  '04-06-p2h': ['true, TypeError', 'true'],
}, {
  '04-06-s5e': '3 true', '04-06-s6d': 'true true', '04-06-p3a': '3 true', '04-06-p3b': 'false true', '04-06-p3c': '5000, 10000',
}, say)

describe('4.6 câu hỏi nhanh', () => {
  const put = (js: string) => run(['<p></p>', `const box = document.querySelector('p'), typed = '${PROBE}';`, js])
  test('m1, p1c chỉ textContent làm chuỗi hoá đá', () => {
    for (const js of ['box.innerHTML = typed;', 'box.innerHTML = `${typed}`;', "box.innerHTML = '' + typed;", 'box.innerHTML = `Không thấy ${typed}`;', 'box.innerHTML = `<i>${typed}</i>`;']) expect(put(js).out, js).toEqual(['alert 1'])
    const safe = put('box.textContent = `Không thấy ${typed}`;')
    expect([safe.out, safe.page.body.textContent]).toEqual([[], `Không thấy ${PROBE}`])
  })
  test('p1e bộ lọc chữ script không chặn được', () => {
    expect(put("box.innerHTML = typed.replaceAll('script', '');").out).toEqual(['alert 1'])
    expect(PROBE.length).toBe(28)
  })
  test('m4, p3e tên có thẻ i', () => {
    const shown = (how: string) => run(['<p></p>', `const p = document.querySelector('p'); p.${how} = 'Khăn <i>mới</i>';`]).page.body
    expect([shown('innerHTML').querySelector('i')?.textContent, shown('textContent').querySelector('i')]).toEqual(['mới', null])
    expect(shown('textContent').textContent).toBe('Khăn <i>mới</i>')
  })
})
