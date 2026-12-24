/** Chụp mọi trang truyện tranh thành từng ảnh. tsx tools/preview/stories.ts 360x800 out/ */
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import basics from '../../src/content/basics'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
await Promise.all(catalog.map(async (entry) => {
  const level = await entry.load()
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log('LỖI', e.message))
  await page.goto('http://localhost:5199/#lab')
  for (const [c, chapter] of [basics, ...level.school].entries()) {
    if (c === 0 && entry.id !== '13-05') continue
    await page.evaluate((h) => { location.hash = h }, `lab/${level.id}/story/${c}`)
    for (let i = 0; i < chapter.scenes.length; i++) {
      await page.locator('.story-text').waitFor()
      await page.waitForTimeout(1500)
      const more = await page.locator('.story-page').evaluate((el) => el.scrollHeight - el.clientHeight)
      if (more > 2) console.log(`${width}x${height} ${level.id} chương ${c} trang ${i}: cuộn ${more}px`)
      await page.locator(width < 700 ? '.panel' : '.scene').screenshot({ path: `${out}/${level.id}-${c}-${i}.png` })
      if (i < chapter.scenes.length - 1) await page.locator('.story footer .go').click()
    }
  }
}))
await browser.close()
