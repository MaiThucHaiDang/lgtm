/** Chụp tháp có nhiệm vụ ngày, bảng truy nã, tiệm, và một trận có phản đòn, đồ dùng, di vật: tsx tools/preview/extras2.ts 360x800 out/ */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import { answer, current } from '../../tests/e2e/bot'

const [size = '360x800', out = '.', id = '13-05'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const level = await catalog.find((l) => l.id === id)!.load()
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600 })
page.setDefaultTimeout(9000)
page.on('pageerror', (e) => console.log('LỖI', e.message, e.stack?.split('\n')[1]))
let n = 0
const shot = async (name: string) => { await page.waitForTimeout(350); await page.screenshot({ path: `${out}/x-${width}-${String(n++).padStart(2, '0')}-${name}.png` }) }
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').waitFor()
await page.waitForTimeout(500)
await page.evaluate(`new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); const rec = { stars: 3, wins: 1, lossStreak: 0, bestCombo: 3, seconds: 9, learned: 1 }; const day = Math.floor((Date.now() + 7 * 3600e3 - 4 * 3600e3) / 864e5); t.objectStore('save').put({ version: 1, coins: 1234, basics: true, cards: {}, seen: [], settings: {}, examDate: new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10), daily: { day, done: ['learn'], streak: 3, best: 4, total: 6, stamps: [day - 2, day - 1, day] }, wanted: { '${id}-p1a': { misses: 2, caught: 0, at: 0 }, '09-02-p1a': { misses: 1, caught: 0, at: 0 }, '11-02-p2a': { misses: 1, caught: 0, at: Date.now() } }, items: { linter: 2, coffee: 1, rollback: 1 }, bag: ['linter', 'rollback'], relics: ['abort'], owned: ['cloak-500'], worn: { cloak: 'cloak-link', bolt: 'bolt-pink', stamp: 'stamp-gold' }, levels: { '13-05': rec, '09-02': rec, '06-07': rec, '${id}': rec } }, 'main'); t.oncomplete = () => done(null) } })`)
await page.reload()
await page.locator('.title').click()
await shot('thap')
await page.locator('.wanted').scrollIntoViewIfNeeded()
await shot('truy-na')
await page.locator('.purse').click()
await shot('tiem')
await page.locator('.shop-try').nth(5).click()
await shot('mac-thu')
await page.locator('.shop-tabs button').nth(1).click()
await shot('do-dung')
await page.locator('.shop-tabs button').nth(2).click()
await shot('di-vat')
const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
if (x > 1) console.log(`tiệm tràn ngang ${x}px`)
await page.getByRole('button', { name: 'Quay lại' }).click()
await openLevel(page, id)
await page.locator('.stagecard h1').waitFor({ timeout: 30000 })
await page.waitForTimeout(3500)
await shot('ra-mat')
await page.getByRole('button', { name: 'Đánh thật' }).click()
let counters = 0
let bag = false
for (let i = 0; i < 40; i++) {
  await page.locator('.question:not(:has(+ .verdict)), .results, .battle-finale, .counter, .volley').first().waitFor({ timeout: 60000 })
  if (await page.locator('.volley').count()) { await page.locator('.bins button:enabled, .volley .go').first().click({ timeout: 2000 }).catch(() => {}); continue }
  if (await page.locator('.counter').count()) {
    if (counters++ === 0) await shot('phan-don')
    await page.locator('.counter .choice').first().click()
    if (counters === 1) await shot('phan-don-xong')
    await page.locator('.counter .go').click().catch(() => {})
    continue
  }
  if (!(await page.locator('.question').count())) break
  if (!bag && await page.locator('.bag button').count() > 1) {
    bag = true
    await shot('tui')
    await page.locator('.bag button').last().click()
    await page.waitForTimeout(300)
  }
  await answer(page, await current(page, level))
  await page.locator('.go-next').click({ timeout: 2500 }).catch(() => {})
  await page.locator('.verdict').waitFor({ state: 'detached' }).catch(() => {})
}
await page.locator('.results').waitFor({ timeout: 30000 })
await page.waitForTimeout(1800)
await shot('ket-qua')
console.log(width, 'phản đòn', counters)
await browser.close()
