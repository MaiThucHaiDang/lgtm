/** Soi Phòng Huy Chương với một bản lưu có sẵn tiến độ: `URL=… npx tsx tools/preview/hall.ts <thư mục> [cỡ…]` */
import { chromium } from '@playwright/test'
import { enterGame } from '../../tests/e2e/nav'
import { stops } from '../../src/ui/journey'

const [out = '.', ...only] = process.argv.slice(2)
const SIZES = only.length ? only : ['360x800', '1280x800', '800x1280', '960x552']
const levels = Object.fromEntries(stops.slice(0, 3).flatMap((s, w) => s.levels.map((l, i) => [l.id, { stars: 1 + ((i + w) % 3), wins: 1, learned: 1, lossStreak: 0, bestCombo: 9, seconds: 200, ...(i === 1 ? { hard: true } : {}) }])))
const save = { version: 2, device: 'thu', touched: 1, wallet: { income: { a: 900 }, spend: {} }, gifts: {}, used: {}, cards: {}, seen: [], settings: {}, levels }
const browser = await chromium.launch()
await Promise.all(SIZES.map(async (size) => {
  const [width, height] = size.split('x').map(Number) as [number, number]
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, deviceScaleFactor: width < 500 ? 2 : 1 })).newPage()
  page.on('pageerror', (e) => console.error('LỖI', size, e.message))
  const shot = async (name: string, wait = 700) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/hc-${size}-${name}.png` }) }
  await page.goto(process.env['URL'] ?? 'http://localhost:5173/')
  await page.locator('.title').waitFor()
  await page.evaluate((v) => new Promise<void>((done) => {
    const r = indexedDB.open('lgtm', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('save')
    r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); t.objectStore('save').put(v, 'main'); t.oncomplete = () => { r.result.close(); done() } }
  }), save)
  await page.reload()
  await enterGame(page)
  await page.locator('.tabs button', { hasText: 'Phòng' }).click()
  await shot('0-cua')
  await page.locator('[data-room="medals"]').click()
  await page.locator('.hall').waitFor()
  await shot('1-chua-treo')
  await page.getByRole('button', { name: 'Treo lên' }).click()
  await page.locator('.peg-new').waitFor()
  await shot('2-vua-treo', 250)
  await page.getByRole('button', { name: 'Treo hết' }).click()
  await page.locator('.tray').waitFor({ state: 'detached' })
  await page.locator('.hall').evaluate((e) => e.scrollTo(0, 0))
  await shot('3-tren')
  await page.locator('.case').nth(2).scrollIntoViewIfNeeded()
  await page.locator('.case').nth(1).evaluate((e) => e.scrollIntoView())
  await shot('4-tu-web')
  await page.locator('.peg-on').nth(6).click()
  await shot('5-xem')
}))
await browser.close()
