/** Chụp phòng vấn đáp và trận phục kích: tsx tools/preview/viva.ts 360x800 out/ */
import { chromium } from '@playwright/test'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(15000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
const shot = (n: string) => page.screenshot({ path: `${out}/v-${width}-${n}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').waitFor()
await page.waitForTimeout(500)
await page.evaluate(`new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); const rec = { stars: 2, wins: 1, lossStreak: 0, bestCombo: 3, seconds: 9, learned: 1 }; t.objectStore('save').put({ version: 1, coins: 120, basics: true, cards: { 'auth.roles': { box: 1, due: 0, seen: 3, wrong: 2 } }, seen: [], settings: {}, levels: { '13-05': rec, '09-02': rec } }, 'main'); t.oncomplete = () => done(null) } })`)
await page.reload()
await page.locator('.title').click()
await page.waitForTimeout(600)
await shot('0-thap')
await page.getByRole('button', { name: 'Phòng vấn đáp' }).click()
await page.waitForTimeout(400)
await shot('1-cua')
await page.getByRole('button', { name: 'Vào phòng' }).click()
await page.locator('.viva-clock').waitFor()
await shot('2-hoi')
for (let i = 0; i < 6; i++) {
  await page.getByRole('button', { name: 'Nói xong, xem đáp án' }).click()
  for (const b of (await page.locator('.viva-parts button').all()).slice(0, 3 - (i % 3))) await b.click()
  if (i === 1) { await page.getByRole('button', { name: 'Thầy hỏi tiếp' }).click(); await page.waitForTimeout(200); await shot('3-cham') }
  await page.locator('.viva-card > .go').click()
}
await page.waitForTimeout(300)
await shot('4-ket')
await page.getByRole('button', { name: 'Về tháp' }).click()
await page.getByRole('button', { name: 'Phục kích đêm' }).click()
await page.locator('.question').waitFor({ timeout: 25000 }).catch(async (e) => { await shot('5-ket-cung'); throw e })
await page.waitForTimeout(600)
await shot('5-phuc-kich')
await browser.close()
