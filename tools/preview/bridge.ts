/** Chụp các trang và câu của chương nối với code: tsx tools/preview/bridge.ts 13-05 360x800 out/ */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'

const [id = '13-05', size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, reducedMotion: 'reduce' })
page.setDefaultTimeout(9000)
page.on('pageerror', (e) => console.log('LỖI', id, e.message))
const url = process.env.URL ?? 'http://localhost:5199/'
await page.goto(url)
await page.locator('.title').waitFor()
await page.waitForTimeout(500)
await page.evaluate(`new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onupgradeneeded = () => r.result.createObjectStore('save'); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); t.objectStore('save').put({ version: 1, coins: 0, basics: true, cards: {}, seen: [], settings: {}, levels: { '${id}': { stars: 1, wins: 0, lossStreak: 0, bestCombo: 0, seconds: 0, learned: 1, chapter: 0 } } }, 'main'); t.oncomplete = () => done(null) } })`)
await page.reload()
await page.locator('.title').click()
await openLevel(page, id)
await page.getByRole('button', { name: 'Ôn phần nối với code' }).click()
for (let i = 0; i < 4 && (await page.locator('.story').count()); i++) {
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${out}/n-${id}-${width}-${i}.png` })
  await page.locator('.story footer .go').click()
}
await browser.close()
