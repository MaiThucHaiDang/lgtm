/** Chụp nút cài đặt và thoát ở mọi màn: tsx tools/preview/menu.ts 360x800 out/ */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600 })
page.setDefaultTimeout(12000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
const shot = (name: string) => page.screenshot({ path: `${out}/m-${width}-${name}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').click()
await openLevel(page, '13-05')
await page.locator('.stagecard h1').waitFor()
await page.waitForTimeout(2200)
await shot('1-ra-mat')
await page.locator('.menu-btn').click()
await page.waitForTimeout(500)
await shot('2-cai-dat')
await page.getByRole('button', { name: 'Ở lại' }).click()
await page.getByRole('button', { name: 'Học' }).click()
await page.locator('.story').waitFor()
await page.waitForTimeout(700)
await shot('3-truyen')
await page.locator('.menu-btn').click()
await page.waitForTimeout(500)
await shot('4-thoat-khi-hoc')
await browser.close()
