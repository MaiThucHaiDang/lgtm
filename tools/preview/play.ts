/** Chơi thật một màn bằng trình duyệt và chụp ảnh từng khoảnh khắc: tsx tools/preview/play.ts 13-05 360x800 out/ [sai=1,5] [calm] */
import { openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import { answer, current } from '../../tests/e2e/bot'

const [id = '13-05', size = '360x800', out = '.', wrongs = 'sai=', extra = ''] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const wrong = new Set(wrongs.slice(4).split(',').filter(Boolean).map(Number))
const entry = catalog.find((l) => l.id === id)!
const level = await entry.load()
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: width < 600, reducedMotion: extra === 'calm' ? 'reduce' : 'no-preference' })
page.setDefaultTimeout(6000)
page.on('pageerror', (e) => console.log('LỖI', e.message, e.stack?.split('\n')[1]))
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text()) && console.log(m.type(), m.text().slice(0, 300)))
let n = 0
const shot = (name: string) => page.screenshot({ path: `${out}/${id}-${width}-${String(n++).padStart(2, '0')}-${name}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').waitFor()
await page.waitForTimeout(900)
await shot('title')
await page.locator('.title').click()
await page.waitForTimeout(1200)
await shot('tower')
await openLevel(page, id)
await page.locator('.stagecard h1').waitFor({ timeout: 30000 })
await page.waitForTimeout(700)
await shot('intro1')
await page.waitForTimeout(3500)
await shot('intro2')
await page.getByRole('button', { name: 'Đánh thật' }).click()
for (let i = 0; i < level.briefing.length; i++) {
  await page.waitForTimeout(500)
  await shot(`brief${i}`)
  for (const b of await page.locator('.demo-picks .token, .compare-side').all()) await b.click()
  await page.waitForTimeout(700)
  await shot(`brief${i}-tried`)
  await page.locator('.briefing > .go').click()
}
// Đếm khung hình trong lúc đánh.
await page.evaluate(`{ window.gaps = []; let last = performance.now(); requestAnimationFrame(function f(t) { gaps.push(t - last); last = t; requestAnimationFrame(f) }) }`)
const t0 = Date.now()
for (let i = 1; i < 40; i++) {
  await page.waitForTimeout(300)
  if (await page.locator('.banner').count()) await shot('banner')
  await page.locator('.question:not(:has(+ .verdict)), .results, .battle-finale, .counter, .volley').first().waitFor({ timeout: 60000 })
  while (await page.locator('.volley').count()) {
    if (await page.locator('.bins button:enabled').count()) await shot('chieu')
    await page.locator('.bins button:enabled, .volley .go').first().click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(250)
    await shot('chieu-xong')
  }
  while (await page.locator('.counter').count()) await page.locator('.counter .choice:enabled, .counter .go').first().click({ timeout: 2000 }).catch(() => {})
  await page.locator('.question:not(:has(+ .verdict)), .results, .battle-finale').first().waitFor({ timeout: 60000 })
  if (!(await page.locator('.question').count())) break
  const od = page.locator('.od-ready')
  if (await od.count() && await page.evaluate(() => !(globalThis as { odTried?: boolean }).odTried)) {
    await page.evaluate(() => { (globalThis as { odTried?: boolean }).odTried = true })
    await od.click()
    await page.waitForTimeout(500)
    await shot('overdrive')
    const text = await page.locator('.od-line code').textContent()
    for (const c of text!) { if (!(await page.locator('.overdrive').count())) break; await page.keyboard.type(c) }
    await page.waitForTimeout(400)
    await shot('overdrive-end')
    continue
  }
  const q = await current(page, level)
  await page.waitForTimeout(350)
  await shot(`${i}-${q.id}`)
  const ok = !wrong.has(i)
  await answer(page, q, ok)
  await page.waitForTimeout(q.kind === 'order' ? 1500 : 480)
  await shot(`${i}-${ok ? 'dung' : 'sai'}`)
  if (!ok) { await page.waitForTimeout(900); await shot(`${i}-sai2`) }
  await page.locator('.go-next').click({ timeout: 4000 }).catch(() => {})
}
const gaps = (await page.evaluate(() => (globalThis as unknown as { gaps: number[] }).gaps)).sort((a, b) => a - b)
console.log(`khung hình: giữa ${gaps[gaps.length >> 1]!.toFixed(1)} ms, 95% ${gaps[Math.floor(gaps.length * 0.95)]!.toFixed(1)} ms, ${gaps.length} khung`)
console.log('trận', (Date.now() - t0) / 1000, 's')
for (let k = 0; k < 6 && !(await page.locator('.results').count()); k++) { await shot('finale'); await page.waitForTimeout(1300) }
await page.locator('.results').waitFor({ timeout: 30000 })
await page.waitForTimeout(1800)
await shot('results')
await browser.close()
