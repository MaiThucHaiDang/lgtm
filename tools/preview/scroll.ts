/** Đo trang truyện nào dài quá màn hình: tsx tools/preview/scroll.ts 360x800 [phần/số phần] [màn chương trang → chụp ra file.png] */
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'

const [size = '360x800', part = '0/1', ...shot] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const [k, n] = part.split('/').map(Number) as [number, number]
const base = process.env.URL ?? 'http://localhost:5199/'
const browser = await chromium.launch()
if (shot.length) {
  const [id, chapter, scene, file] = shot as [string, string, string, string]
  const page = await browser.newPage({ viewport: { width, height } })
  await page.goto(`${base}#lab/${id}/story/${chapter}`)
  for (let i = 0; i < Number(scene); i++) await page.locator('.story footer .go').click()
  await page.waitForTimeout(1500)
  await page.screenshot({ path: file })
} else {
  const todo = catalog.filter((_, i) => i % n === k)
  let pages = 0
  await Promise.all([0, 1, 2, 3].map(async () => {
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', (e) => console.log('LỖI', e.message))
    await page.goto(`${base}#lab`)
    for (let entry = todo.shift(); entry; entry = todo.shift()) {
      const level = await entry.load()
      for (const [c, chapter] of level.school.entries()) {
        await page.evaluate((h) => { location.hash = h }, `lab/${level.id}/story/${c + 1}`)
        for (let i = 0; i < chapter.scenes.length; i++) {
          await page.locator('.story-text').waitFor()
          await page.waitForTimeout(120)
          pages++
          const more = await page.locator('.story-page').evaluate((el) => el.scrollHeight - el.clientHeight)
          if (more > 2) console.log(`${size} ${level.id} chương ${c + 1} trang ${i}: cuộn ${more}px`)
          if (i < chapter.scenes.length - 1) await page.locator('.story footer .go').click()
        }
      }
    }
  }))
  console.log(size, part, pages, 'trang')
}
await browser.close()
