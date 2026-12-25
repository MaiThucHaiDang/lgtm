/** Phòng vấn đáp trên code thật: tsx tools/preview/repo.ts 360x800 out/ file1.js file2.js */
import { toRoom } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'

const [size = '360x800', out = '.', ...files] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(9000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
const shot = (n: string) => page.screenshot({ path: `${out}/r-${width}-${n}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').click()
await toRoom(page, 'viva')
await page.locator('.viva-repo input').nth(1).setInputFiles(files)
await page.locator('.viva-found').waitFor()
await page.locator('.viva-repo').scrollIntoViewIfNeeded()
await page.waitForTimeout(300)
await shot('1-chon')
await page.getByRole('button', { name: 'Hỏi trên code của tôi' }).click()
await page.locator('.viva-clock').waitFor()
await shot('2-hoi')
await page.getByRole('button', { name: 'Nói xong, xem đáp án' }).click()
await page.waitForTimeout(300)
await shot('3-dap')
const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
console.log(width, x > 1 ? `tràn ngang ${x}px` : 'ổn')
await browser.close()
