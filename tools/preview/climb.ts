/** Leo 5 tầng rồi cố tình thua: tsx tools/preview/climb.ts 360x800 out/ */
import { toRoom } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import { answer, current } from '../../tests/e2e/bot'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const IDS = ['13-05', '09-02', '11-02', '01-01', '06-01']
const levels = await Promise.all(IDS.map((id) => catalog.find((l) => l.id === id)!.load()))
const every = { ...levels[0]!, minions: [], phases: [{ ...levels[0]!.phases[0]!, pool: levels.flatMap((l) => l.phases.flatMap((p) => p.pool)) }] }
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height } })
page.setDefaultTimeout(12000)
page.on('pageerror', (e) => console.log('LỖI', e.message, e.stack?.split('\n')[1]))
let n = 0
const shot = async (name: string) => { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/c-${width}-${n++}-${name}.png` }) }
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').waitFor()
await page.waitForTimeout(400)
await page.evaluate(`new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); const rec = { stars: 2, wins: 1, lossStreak: 0, bestCombo: 3, seconds: 9, learned: 1 }; t.objectStore('save').put({ version: 1, coins: 10, basics: true, cards: {}, seen: [], settings: {}, levels: Object.fromEntries(${JSON.stringify(IDS)}.map((i) => [i, rec])) }, 'main'); t.oncomplete = () => done(null) } })`)
await page.reload()
await page.locator('.title').click()
await toRoom(page, 'climb')
let floor = 1
for (let i = 0; i < 90; i++) {
  await page.locator('.question:not(:has(+ .verdict)), .counter, .climb-gifts, .climb h3, .climb .loot').first().waitFor({ timeout: 25000 })
  if (await page.locator('.climb .loot').count()) break
  if (await page.locator('.climb-gifts').count()) { if (floor === 1) await shot('qua'); await page.locator('.climb-gifts button').first().click(); floor++; continue }
  if (await page.locator('.climb h3').count()) { await page.getByRole('button', { name: 'Nói xong' }).click(); await shot('noi-to'); await page.getByRole('button', { name: /^Nói được/ }).click(); continue }
  if (await page.locator('.counter').count()) { await page.locator('.counter .choice:enabled, .counter .go').first().click().catch(() => {}); continue }
  if (i === 0 || i === 4) await shot('danh')
  await answer(page, await current(page, every), floor < 6)
  await page.locator('.go-next').click({ timeout: 2500 }).catch(() => {})
  await page.locator('.verdict').waitFor({ state: 'detached', timeout: 4000 }).catch(() => {})
}
await shot('ket')
console.log(width, 'tầng', await page.locator('.climb-floor b').innerText(), await page.locator('.loot b').innerText())
await browser.close()
