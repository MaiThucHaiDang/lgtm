/** Chụp từng bộ trang phục trong trận thật: `URL=… npx tsx tools/preview/suits.ts 360x800 <thư mục> lgtm dragon` */
import { chromium } from '@playwright/test'
import { openLevel } from '../../tests/e2e/nav'

const [size = '360x800', out = '.', ...arts] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
await Promise.all(arts.map(async (art) => {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage()
  page.on('pageerror', (e) => console.error('LỖI', art, e.message))
  await page.goto(process.env['URL'] ?? 'http://localhost:5173/')
  await page.locator('.title').waitFor()
  await page.evaluate((suit) => new Promise<void>((done) => {
    const open = indexedDB.open('lgtm', 1)
    open.onsuccess = () => {
      const st = open.result.transaction('save', 'readwrite').objectStore('save')
      st.put({ version: 2, device: 'x', touched: 1, gifts: {}, used: {}, cards: {}, seen: [], levels: {}, wallet: { income: {}, spend: {} }, owned: [suit], worn: { suit } }, 'main').onsuccess = () => { open.result.close(); done() }
    }
  }), `suit-${art}`)
  await page.reload()
  await page.locator('.title').click()
  await openLevel(page, '01-01')
  await page.getByRole('button', { name: 'Đánh thật' }).click()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.locator('.question').waitFor()
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${out}/suit-${art}-${width}.png` })
}))
await browser.close()
