/** Chụp màn đăng nhập: `URL=… npx tsx tools/preview/signin.ts <thư mục>` */
import { chromium } from '@playwright/test'
import { enterGame } from '../../tests/e2e/nav'

const browser = await chromium.launch()
for (const [width, height] of [[360, 800], [1280, 800], [740, 360]] as const) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log('LỖI', e.message))
  await page.goto(process.env['URL'] ?? 'http://localhost:4195/')
  await page.locator('.title').click()
  await page.locator('.signin .google').waitFor()
  await page.waitForTimeout(1300)
  await page.screenshot({ path: `${process.argv[2] ?? '.'}/signin-${width}.png` })
  if (width === 360) { await page.reload(); await enterGame(page); console.log('bấm Để sau vào được trang Nhà:', await page.locator('.home').count() === 1) }
  await page.close()
}
await browser.close()
