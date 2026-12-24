/** Máy chơi thử một màn nghe, gõ sai vài chữ, chụp ảnh: tsx tools/preview/listen.ts en-02 360x800 out/ */
import { chromium } from '@playwright/test'
import { keysOf, lineById, listenLevels } from '../../src/content/english'

const [id = 'en-02', size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600 })
page.setDefaultTimeout(15000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
page.on('console', (m) => m.type() === 'error' && console.log('error', m.text().slice(0, 200)))
let n = 0
const shot = (name: string) => page.screenshot({ path: `${out}/l-${id}-${width}-${String(n++).padStart(2, '0')}-${name}.png` })
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').click()
await page.locator(`[data-listen="${id}"]`).scrollIntoViewIfNeeded()
await page.waitForTimeout(500)
await shot('thap')
await page.locator(`[data-listen="${id}"]`).click()
await page.locator('.stagecard h1').waitFor()
await page.waitForTimeout(2200)
await shot('ra-mat')
await page.getByRole('button', { name: 'Luyện tai trước' }).click()
await page.locator('.hear').first().click()
await page.waitForTimeout(300)
await shot('luyen-tai')
await page.getByRole('button', { name: 'Đánh luôn' }).click()
const level = listenLevels.find((l) => l.id === id)!
let typed = 0
let seen = 0
for (let guard = 0; guard < 900; guard++) {
  if (await page.locator('.results').count()) break
  const go = page.locator('.round-card .go')
  if (await go.count()) { await page.waitForTimeout(900); await shot('vong'); await go.click(); continue }
  // Đáp án lấy từ React: ô đang gõ không để lộ chữ trên màn hình.
  const key = (await page.evaluate(`(() => { const el = document.querySelector('.slots'); if (!el) return ''; const f = Object.keys(el).find((k) => k.startsWith('__reactFiber')); const up = (x) => { while (x && !x.memoizedProps?.s) x = x.return; return x?.memoizedProps.s }; const s = [up(el[f]), up(el[f].alternate)].filter(Boolean).sort((a, b) => b.typed - a.typed || b.at - a.at || b.elapsed - a.elapsed)[0]; return s && s.status !== 'solved' ? s.prompt.keys[s.at] : '' })()`)) as string
  // Hai câu đầu đã gõ xong: chụp cả nghĩa và mẹo.
  if (await page.evaluate(() => (document.querySelector('.keys')?.getBoundingClientRect().bottom ?? 0) > innerHeight || document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.slot-word')].some((w) => w.getBoundingClientRect().right > innerWidth))) console.log('TRÀN', await page.locator('.ask').textContent())
  if (!key && seen < 2 && (await page.locator('.listen-gloss').count())) { seen++; await page.waitForTimeout(350); await shot('nghia'); await page.locator('.listen-next').click(); continue }
  if (!key && (await page.locator('.listen-next').count())) { await page.locator('.listen-next').click(); continue }
  if (!key) { await page.waitForTimeout(120); continue }
  if (typed === 3 || typed === 20) { await page.keyboard.press(key === 'Z' ? 'X' : 'Z'); await page.waitForTimeout(140); await shot('sai'); await page.waitForTimeout(300); await shot('doi-nguoc') }
  await page.keyboard.press(key)
  typed++
  if (typed === 6 || typed === 30) { await page.waitForTimeout(190); await shot('dung') }
  await page.waitForTimeout(60)
}
await page.waitForTimeout(600)
await shot('ket')
console.log(id, level.title, typed, 'ký tự,', keysOf(lineById.get('xt730')!.show), await page.locator('.results h1').textContent())
await browser.close()
