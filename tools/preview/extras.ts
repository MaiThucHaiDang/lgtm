/** Chụp các màn phụ: gợi ý ba mức, tạm dừng, thua trận, đánh lại, Codex. tsx tools/preview/extras.ts 360x800 out/ */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import { answer, current } from '../../tests/e2e/bot'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const level = await catalog.find((l) => l.id === '13-05')!.load()
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
let n = 0
const shot = (name: string) => page.screenshot({ path: `${out}/x-${width}-${String(n++).padStart(2, '0')}-${name}.png` })
const waitQuestion = () => page.locator('.question:not(:has(+ .verdict))').waitFor({ timeout: 20000 })
await page.goto('http://localhost:5199/')
await page.locator('.title').click()
await openLevel(page, '13-05')
await page.getByRole('button', { name: 'Đánh thật' }).click()
await page.getByText('Bỏ qua').click()
await waitQuestion()
await page.locator('.hint-btn').click()
await page.waitForTimeout(300); await shot('goi-y-1')
await page.locator('.sheet .ghost').click(); await page.waitForTimeout(300); await shot('goi-y-2')
await page.locator('.sheet .ghost').click(); await page.waitForTimeout(300); await shot('goi-y-3')
await page.locator('.sheet .go').click()
await page.locator('.hud .icon').click(); await page.waitForTimeout(300); await shot('tam-dung')
await page.locator('.sheet .go').click()
await page.goBack().catch(() => {}); await page.waitForTimeout(300); await shot('nut-back')
await page.locator('.sheet .go').click()
while (!(await page.locator('.results').count())) {
  await page.locator('.question:not(:has(+ .verdict)), .results').first().waitFor({ timeout: 20000 })
  if (await page.locator('.results').count()) break
  await answer(page, await current(page, level), false)
  await page.waitForTimeout(400)
  if (await page.locator('.go-next').count()) await page.locator('.go-next').click()
  await page.waitForTimeout(300)
  if (!(await page.locator('.question, .banner').count())) await page.waitForTimeout(1700)
}
await page.waitForTimeout(400); await shot('thua')
await page.locator('.results .go').click()
await waitQuestion(); await shot('danh-lai')
await page.locator('.hud .icon').click()
await page.locator('.sheet .ghost').click()
await page.waitForTimeout(500); await shot('thap')
await page.locator('.icon').first().click()
await page.locator('.concept-head').first().click(); await page.waitForTimeout(300); await shot('codex')
await page.locator('.find').fill('chu so huu'); await page.waitForTimeout(200); await shot('codex-tim')
await page.locator('.icon').first().click()
await page.locator('.icon').nth(1).click(); await page.waitForTimeout(300); await shot('thiet-lap')
await browser.close()
