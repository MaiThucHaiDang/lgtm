/** Chụp vài câu trong phòng thử: tsx tools/preview/lab.ts 360x800 out/ 08-02-p2g 02-03-p3a/right … */
import { chromium } from '@playwright/test'

const [size = '360x800', out = '.', ...ids] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
for (const q of ids) {
  await page.goto(`${process.env.URL ?? 'http://localhost:5199/'}?${q}#lab/${q.slice(0, 5)}/${q}`)
  await page.locator('.panel-body').waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/q-${q.replace('/', '-')}-${width}.png` })
  console.log(q, await page.evaluate(`[...document.querySelectorAll('.panel *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className + ' ' + Math.round(e.getBoundingClientRect().right)).slice(0, 5).join(' | ')`))
}
await browser.close()
