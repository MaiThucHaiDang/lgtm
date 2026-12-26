/** Chụp đấu trường của một màn, không cần chơi: tsx tools/preview/boss.ts 13-05 1280x800 out/ */
import { enterGame, openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'

const [id = '13-05', size = '1280x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600 })
page.on('pageerror', (e) => console.log('LỖI', e.message))
const shot = (name: string) => page.screenshot({ path: `${out}/b-${id}-${width}-${name}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await enterGame(page)
await page.waitForTimeout(600)
if (id === '13-05') await shot('0-thap')
await openLevel(page, id)
await page.locator('.stagecard h1').waitFor({ timeout: 30000 })
await page.waitForTimeout(2600)
await shot('1-ra-mat')
await page.getByRole('button', { name: 'Đánh thật' }).click()
await page.waitForTimeout(400)
await page.getByText('Bỏ qua').click()
await page.locator('.question').waitFor({ timeout: 20000 })
await page.waitForTimeout(1500)
await shot('2-linh')
await browser.close()
