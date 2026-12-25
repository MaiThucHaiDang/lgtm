/** Làm trọn một đề phản biện: tsx tools/preview/critique.ts 360x800 out/ */
import { toRoom } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { FLAWS, specCases } from '../../src/content/specs'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const spec = specCases[0]!
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
let n = 0
const shot = async (name: string) => { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/p-${width}-${n++}-${name}.png` }) }
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').click()
await toRoom(page, 'critique')
await shot('cua')
await page.getByRole('button', { name: /^Mở đề/ }).click()
const flawed = spec.lines.flatMap((l, i) => (l.flaw ? [i] : []))
for (const i of [0, ...flawed.slice(1)]) await page.locator('.spec button').nth(i).click()
await shot('gach')
await page.getByRole('button', { name: /^Đập búa/ }).click()
await shot('ket-gach')
await page.getByRole('button', { name: 'Gọi tên từng chỗ hở' }).click()
for (const i of flawed) {
  await page.locator('.critique-pick button', { hasText: FLAWS[spec.lines[i]!.flaw!.kind].name }).click()
  if (i === flawed.at(-1)) await shot('ten')
  await page.locator('.viva-card > .go').click()
}
for (let i = 0; i < 2; i++) {
  await page.locator('textarea').fill('Đặt sớm nhất trước 14 ngày, xa hơn thì 400. Ví dụ đặt 16/03 nhận 400.')
  await page.getByRole('button', { name: 'Viết xong' }).click()
  for (const b of await page.locator('.viva-parts button').all()) await b.click()
  if (i === 0) await shot('viet')
  await page.locator('.viva-card > .go').click()
}
await shot('diem')
const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
console.log(width, await page.locator('.exam-score b').innerText(), x > 1 ? `tràn ${x}px` : '')
await browser.close()
