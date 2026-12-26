/** Đi trọn một chuyến thư: tsx tools/preview/trip.ts 360x800 out/ */
import { enterGame, toRoom } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { trips } from '../../src/content/trips'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const trip = trips[1]!
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
let n = 0
const shot = async (name: string) => { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/w-${width}-${n++}-${name}.png` }) }
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await enterGame(page)
await toRoom(page, 'trip')
await shot('cua')
await page.locator('.trip-list button').nth(1).click()
for (const [i, s] of trip.stops.entries()) {
  const all = page.locator('.trip-next > button')
  if (i === 3) { const texts = await all.locator('code').allInnerTexts(); await all.nth(texts.findIndex((t) => t !== s.code)).click(); await shot('vap') }
  await all.filter({ has: page.locator('code', { hasText: s.code }) }).first().click()
}
await shot('toi-noi')
await page.locator('.trip-next .go').click()
for (let k = 0; k < 3; k++) {
  const net = await page.locator('.clues dd').nth(1).innerText()
  const b = trip.breaks.find((x) => x.network === net)!
  if (k === 0) { await page.locator('.road button').nth((b.at + 1) % trip.stops.length).click(); await shot('dau-vet') }
  await page.locator('.road button').nth(b.at).click()
  if (k === 0) await shot('trung')
  await page.locator('.viva-card > .go').click()
}
await shot('ket')
const score = await page.locator('.exam-score b').innerText()
await page.getByRole('button', { name: 'Che hết' }).click()
await shot('ke')
await page.getByRole('button', { name: 'Kể xong' }).click()
for (const [i, b] of (await page.locator('.road-tell button').all()).entries()) if (i !== 3) await b.click()
await page.waitForTimeout(800)
await shot('danh-dau')
await page.getByRole('button', { name: 'chấm đi' }).click()
await shot('diem-ke')
await page.getByRole('button', { name: 'Kể lại lần nữa' }).click()
await shot('ke-lan-hai')
await page.getByRole('button', { name: 'Quay lại' }).click()
await shot('cua-sau')
const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
console.log(width, score, x > 1 ? `tràn ${x}px` : '')
await browser.close()
