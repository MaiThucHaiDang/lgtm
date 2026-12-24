/** Mọi tranh của từng màn, mỗi màn một tờ để soi chồng chữ: tsx tools/preview/scenes.ts out/ 09-05 13-04 … */
import { chromium } from '@playwright/test'

const [out = '.', ...ids] = process.argv.slice(2)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1500, height: 700 }, reducedMotion: 'reduce' })
for (const id of ids) {
  await page.goto(`${process.env.URL ?? 'http://localhost:5199/'}?${id}#lab/${id}/tranh`)
  await page.locator('.lab-pics .scene').first().waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/tranh-${id}.png`, fullPage: true })
}
await browser.close()
