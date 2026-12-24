import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-04'
import { run, runLevel } from './dom-tiny'

runLevel(level, {
  '04-04-s5e': ['TypeError', 'Sân A'],
  '04-04-s6b': ['TypeError', 'true'],
  '04-04-p1a': ['TypeError', 'Ba món'],
  '04-04-p1b': ['TypeError', '90000 đ'],
  '04-04-p1c': ['TypeError', '540000'],
  '04-04-p1d': ['TypeError', 'true'],
  '04-04-p1e': ['TypeError', 'Hà'],
  '04-04-p1f': ['50000, TypeError', '50000'],
  '04-04-p1g': ['TypeError', '3'],
  '04-04-p1h': ['TypeError', 'Trống'],
}, {
  '04-04-s5f': '1', '04-04-s6d': 'vui', '04-04-p3a': '540000', '04-04-p3b': 'có ma', '04-04-p3c': 'false true', '04-04-p3d': 'true Đang tải',
})

const lookup = (html: string, selector: string) => run([html, `console.log(document.querySelector(${selector}) === null)`]).out[0] === 'false'

describe('4.4 câu hỏi nhanh', () => {
  test('câu lỗi đúng như trong đề', () => {
    const message = (js: string) => run(['<p>a</p>', 'const o = null;', js]).error?.message
    expect(message('o.value;')).toBe("Cannot read properties of null (reading 'value')")
    expect(message('o.textContent = 1;')).toBe("Cannot set properties of null (setting 'textContent')")
    expect(message('o.hidden = true;')).toBe("Cannot set properties of null (setting 'hidden')")
    expect(message("o.addEventListener('click', 1);")).toBe("Cannot read properties of null (reading 'addEventListener')")
    expect(message("document.querySelector('p').addEventListene('click', 1);")).toContain('is not a function')
  })
  test('m2 chỉ #tong tìm thấy', () => {
    const p = '<p id="tong" class="so">0 đ</p>'
    expect(["'#tong'", "'.tong'", "'tong'", "'#so'"].map((s) => lookup(p, s))).toEqual([true, false, false, false])
  })
  test('m3, s6e đổi cây không đổi HTML gốc: dựng lại là chữ cũ', () => {
    const html = '<h1>Sân A</h1>'
    expect(run([html, "document.querySelector('h1').textContent = 'Sân B';"]).page.body.textContent).toBe('Sân B')
    expect(run([html]).page.body.textContent).toBe('Sân A')
  })
  test('m7 dòng 1 chạy qua, dòng 2 nổ ở oGia', () => {
    const { error } = run(['<i></i><b></b>', "const loi = document.querySelector('i'), gia = document.querySelector('b'), oGia = null, nut = null;", "loi.textContent = '';", 'gia.textContent = oGia.value;'])
    expect(error?.message).toContain("reading 'value'")
  })
})
