import { describe, expect, test } from 'vitest'
import level from '../../src/content/worlds/w04/04-03'
import { run, runLevel } from './dom-tiny'

runLevel(level, {
  '04-03-s5e': ['Mời vào', 'Đây là giấy'],
  '04-03-s6c': ['NaN', '2'],
  '04-03-p2a': ['6000015000', '75000'],
  '04-03-p2b': ['Cart (NaN)', 'Cart (1)'],
  '04-03-p2c': ['Hết hàng', 'Chưa điền'],
  '04-03-p2d': ['03000020000', '50000'],
  '04-03-p2e': ['NaN', '2'],
  '04-03-p2f': ['Đạt', 'Trượt: tổng là chữ'],
  '04-03-p2g': ['Vào sân', 'Chưa đủ tuổi'],
  '04-03-p2h': ['75 number', '12 number'],
}, {
  '04-03-s5f': '1 6', '04-03-s6d': '2 true', '04-03-p3a': '2', '04-03-p3b': '13 false', '04-03-p3c': '30', '04-03-p3d': 'mới 0',
})

const value = (js: string) => run([`console.log(${js})`]).out[0]

describe('4.3 câu hỏi nhanh', () => {
  test('giá trị đọc từ trang là chữ', () => {
    const { out } = run(['<button data-price="5">Add</button>', '<input value="3">', "console.log(typeof document.querySelector('button').dataset.price, typeof document.querySelector('input').value)"])
    expect(out).toEqual(['string string'])
  })
  test('dán hay tính', () => {
    expect(["'5' + '3'", "Number('5') + Number('3')", "Number('5' + '3')", "'6' * '2'", "2 + 3 + '4'", "'2' + 3 + 4", "'180000' + '180000'"].map(value)).toEqual(['53', '8', '53', '12', '54', '234', '180000180000'])
    expect(["'7' + Number('2')", "Number('1.5')", "Number('abc')"].map(value)).toEqual(['72', '1.5', 'NaN'])
  })
  test('chỗ trống và phép so', () => {
    expect(['undefined + 1', 'NaN + 1', '(undefined || 0) + 1'].map(value)).toEqual(['NaN', 'NaN', '1'])
    expect(["'1' == 1", "'1' === 1", "Number('1') === 1", "'' == 0", "'' === 0", "'9' > '10'"].map(value)).toEqual(['true', 'false', 'true', 'true', 'false', 'true'])
  })
})
