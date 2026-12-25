/** Chụp năm trang chính, nhiệm vụ, chuỗi: `URL=… npx tsx tools/preview/shell.ts 360x800 <thư mục> [new|mid]` */
import { chromium } from '@playwright/test'
import { enterGame } from '../../tests/e2e/nav'
import { sorted } from '../../src/ui/journey'

const [size = '360x800', out = '.', kind = 'mid'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, isMobile: width < 600 })
page.on('pageerror', (e) => console.error('LỖI', e.message))
page.on('console', (m) => m.type() === 'error' && console.error('console', m.text()))
const url = process.env['URL'] ?? 'http://localhost:5173/'
await page.goto(url)
await page.locator('.title').waitFor()
if (kind === 'mid') {
  const learned = sorted.slice(0, 17).map((l) => l.id)
  await page.evaluate((ids) => new Promise<void>((done) => {
    const open = indexedDB.open('lgtm', 1)
    open.onsuccess = () => {
      const st = open.result.transaction('save', 'readwrite').objectStore('save')
      const get = st.get('main')
      get.onsuccess = () => {
        const day = Math.round(Date.UTC(new Date(Date.now() - 4 * 3600e3).getFullYear(), new Date(Date.now() - 4 * 3600e3).getMonth(), new Date(Date.now() - 4 * 3600e3).getDate()) / 864e5)
        const levels = Object.fromEntries(ids.map((id, i) => [id, { stars: 1 + (i % 3), wins: i % 4 ? 1 : 0, learned: 1, lossStreak: 0, bestCombo: 9, seconds: 200, hard: i % 5 === 0 }]))
        const s = { version: 2, device: 'x', touched: 1, gifts: {}, used: {}, cards: {}, seen: [], settings: { music: 0, sfx: 0, vibrate: false, shake: true, calm: false, bigText: false, untimed: false }, ...get.result, levels, owned: ['suit-intern', 'suit-linter'], worn: { suit: 'suit-linter' },
          wallet: { income: { a: 6000 }, spend: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`star:${i + 1}`, 5])) },
          daily: { stamps: Array.from({ length: 9 }, (_, i) => day - 8 + i), streak: 9, best: 9, total: 9, day }, wanted: { '09-02-m1': { misses: 3, at: 1 }, '11-02-m1': { misses: 2, at: 1 }, '13-05-m1': { misses: 2, at: Date.now() } } }
        st.put(s, 'main').onsuccess = () => { open.result.close(); done() }
      }
    }
  }), learned)
  await page.reload()
}
await enterGame(page)
await page.locator('.home').waitFor()
const shot = async (name: string, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: `${out}/${name}-${width}.png` }) }
await shot('home', 1300)
await page.locator('.home').evaluate((el) => el.scrollTo(0, 9999))
await shot('home2')
const tab = (n: string) => page.locator('.tabs button', { hasText: n }).click()
await tab('Màn')
await shot('map', 1200)
await page.locator('.scrub-next').click()
await shot('map-next', 1200)
const track = (await page.locator('.scrub-track').boundingBox())!
await page.mouse.move(track.x + 40, track.y + 20)
await page.mouse.down()
await page.mouse.move(track.x + track.width * 0.6, track.y + 20, { steps: 12 })
await shot('map-drag', 200)
await page.mouse.move(track.x + track.width * 0.62, track.y + 20, { steps: 3 })
await page.mouse.up()
await shot('map-far', 1200)
await tab('Phòng')
await shot('rooms')
await tab('Tiệm')
await shot('shop')
await page.locator('.shop-try').nth(1).click()
await shot('shop-try')
await tab('Hạng')
await shot('rank')
if (kind === 'mid') await page.locator('.rank-buy .go').click()
await shot('rank-buy', 250)
await page.locator('.rank').evaluate((el) => el.scrollTo(0, 9999))
await shot('rank2')
await tab('Nhà')
await page.waitForTimeout(500)
await page.locator('.chip-fire').click()
await shot('streak')
await page.goBack()
await page.waitForTimeout(400)
await page.locator('.home-quests-top').click()
await shot('quests')
await page.goBack()
await page.waitForTimeout(600)
console.log('sau Back:', await page.locator('.home').count() ? 'về Nhà' : 'SAI')
await page.locator('.icon[aria-label="Thiết lập"]').click()
await shot('settings')
await browser.close()
