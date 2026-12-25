/** Soi mọi trang ở các cỡ máy tính bảng, dọc và ngang; báo chỗ tràn ngang: `URL=… npx tsx tools/preview/tablet.ts <thư mục> [cỡ…]` */
import { chromium } from '@playwright/test'
import { openLevel, toMap } from '../../tests/e2e/nav'

const [out = '.', ...only] = process.argv.slice(2)
const SIZES = only.length ? only : ['800x1280', '1280x752', '600x960', '960x552', '768x1024', '1024x768']
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
await Promise.all(SIZES.map(async (size) => {
  const [width, height] = size.split('x').map(Number) as [number, number]
  const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage()
  page.on('pageerror', (e) => console.error('LỖI', size, e.message))
  const shot = async (name: string, wait = 900) => {
    await page.waitForTimeout(wait)
    await page.screenshot({ path: `${out}/${size}-${name}.png` })
    const wide = await page.evaluate(`[...document.querySelectorAll('main *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 2 && r.left < innerWidth && !e.closest('.pager, .town-map, .town, svg, .shop-stage, .code, pre') }).slice(0, 3).map((e) => e.tagName + '.' + e.className)`) as string[]
    if (wide.length) console.log(size, name, 'tràn ngang:', wide.join(' | '))
  }
  await page.goto(process.env['URL'] ?? 'http://localhost:5173/')
  await page.locator('.title').click()
  await page.locator('.home').waitFor()
  await shot('nha', 1400)
  await toMap(page, 10)
  await shot('man', 1200)
  for (const [tab, name] of [['Phòng', 'phong'], ['Tiệm', 'tiem'], ['Hạng', 'hang']] as const) { await page.locator('.tabs button', { hasText: tab }).click(); await shot(name) }
  await page.locator('.tabs button', { hasText: 'Nhà' }).click()
  await openLevel(page, '09-02')
  await page.locator('.ways').waitFor()
  await shot('ra-mat', 2500)
  await page.locator('.ways').getByRole('button', { name: 'Học' }).click()
  await page.locator('.story').waitFor()
  await shot('truyen', 1200)
  await page.getByRole('button', { name: 'Cài đặt và thoát' }).click()
  await page.getByRole('button', { name: 'Thoát', exact: true }).click()
  await openLevel(page, '09-02')
  await page.locator('.ways').getByRole('button', { name: 'Đánh thật' }).click()
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.locator('.question').waitFor()
  await shot('danh', 1500)
}))
await browser.close()
