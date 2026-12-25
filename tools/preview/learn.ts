/** Chơi thật phần "Học rồi đánh" và chụp từng bước: tsx tools/preview/learn.ts 13-05 360x800 out/ [sai=2] */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import basics from '../../src/content/basics'
import { lessonLevel } from '../../src/engine/lesson'
import { answer, current } from '../../tests/e2e/bot'

const [id = '13-05', size = '360x800', out = '.', wrongs = 'sai='] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const wrong = new Set(wrongs.slice(4).split(',').filter(Boolean).map(Number))
const entry = catalog.find((l) => l.id === id)!
const level = lessonLevel(await entry.load(), basics)
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height } })
page.setDefaultTimeout(10000)
page.on('pageerror', (e) => console.log('LỖI', e.message, e.stack?.split('\n')[1]))
let n = 0
const shot = (name: string) => page.screenshot({ path: `${out}/hoc-${id}-${width}-${String(n++).padStart(2, '0')}-${name}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').click()
await openLevel(page, id)
await page.getByRole('button', { name: 'Học rồi đánh' }).click()
const t0 = Date.now()
let asked = 0
for (;;) {
  await page.locator('.story, .question:not(:has(+ .verdict)), .results, .battle-finale').first().waitFor({ timeout: 30000 })
  if (await page.locator('.story').count()) {
    await page.waitForTimeout(500)
    if (n === 0) {
      await shot('truyen')
      while (!(await page.locator('.term').count())) { await page.locator('.story footer .go').click(); await page.waitForTimeout(400) }
      await page.locator('.term').first().click()
      await page.waitForTimeout(400)
      await shot('nghia-cua-tu')
      await page.getByRole('button', { name: 'Hiểu rồi!' }).click()
    }
    while (await page.locator('.story').count()) { await page.locator('.story footer .go').click(); await page.waitForTimeout(150) }
    continue
  }
  if (!(await page.locator('.question').count())) break
  const q = await current(page, level)
  asked++
  await page.waitForTimeout(900)
  await shot(q.id)
  const ok = !wrong.has(asked)
  await answer(page, q, ok)
  await page.waitForTimeout(q.kind === 'order' ? 2200 : 900)
  await shot(`${q.id}-${ok ? 'dung' : 'sai'}`)
  await page.locator('.go-next').click({ timeout: 4000 }).catch(() => {})
  await page.locator('.verdict').waitFor({ state: 'detached' })
}
console.log(id, size, asked, 'câu,', (Date.now() - t0) / 1000, 's')
await page.locator('.results').waitFor({ timeout: 30000 })
await page.waitForTimeout(1500)
await shot('ket-qua')
await page.getByRole('button', { name: /^Về /  }).click()
await page.waitForTimeout(700)
await shot('thap')
await browser.close()
