/** Máy chơi thử: học hết phần nối và đánh thắng từng màn, báo lỗi và chỗ chữ tràn. tsx tools/preview/all.ts 360x800 [09-05 …] */
import { enterGame, openLevel } from '../../tests/e2e/nav'
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import { lessonLevel } from '../../src/engine/lesson'
import { answer, current } from '../../tests/e2e/bot'

const [size = '360x800', ...only] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const queue = catalog.filter((l) => !only.length || only.includes(l.id))
const url = process.env.URL ?? 'http://localhost:5199/'
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const save = (id: string) => `new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onupgradeneeded = () => r.result.createObjectStore('save'); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); t.objectStore('save').put({ version: 1, coins: 0, basics: true, cards: {}, seen: [], settings: {}, levels: { '${id}': { stars: 1, wins: 1, lossStreak: 0, bestCombo: 0, seconds: 0, learned: 1, chapter: 0 } } }, 'main'); t.oncomplete = () => done(null) } })`
async function run(id: string) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 600, reducedMotion: 'reduce' })
  page.setDefaultTimeout(15000)
  const notes = new Set<string>()
  page.on('pageerror', (e) => notes.add(`LỖI ${e.message}`))
  const level = await catalog.find((l) => l.id === id)!.load()
  const fresh = '.question:not(:has(+ .verdict))'
  let asked = 0
  let stamped = false
  // MODE=fight thì chỉ đánh thật; JOBS là số trang chạy cùng lúc.
  for (const mode of (process.env.MODE === 'fight' ? ['Đánh thật'] : ['Ôn phần nối với code', 'Đánh thật']) as ('Ôn phần nối với code' | 'Đánh thật')[]) {
    const began = Date.now()
    await page.goto(url)
    await page.locator('.title').waitFor()
    await page.waitForTimeout(500)
    await page.evaluate(save(id))
    await page.reload()
    await enterGame(page)
    await openLevel(page, id)
    await page.getByRole('button', { name: mode }).click()
    const lv = mode === 'Đánh thật' ? level : lessonLevel(level, null)
    for (let guard = 0; guard < 160; guard++) {
      await page.locator(`${fresh}, .story, .results, .battle-finale, .counter, .volley`).first().waitFor({ timeout: 30000 })
      if (await page.locator('.counter, .volley').count()) {
        // Boss cãi, chiêu riêng, Đóng Dấu: bấm đại một ô rồi đi tiếp, trận vẫn phải chạy tới cuối.
        if (await page.locator('.slip').count()) stamped = true
        await page.locator('.counter .choice:enabled, .counter .go, .bins button:enabled, .volley .go').first().click({ timeout: 1500 }).catch(() => {})
        await page.waitForTimeout(60)
        guard--
        if (Date.now() - began > 150_000) { notes.add(`${mode}: kẹt ở chiêu`); break }
        continue
      }
      if (await page.locator('.story').count()) { await page.locator('.story footer .go').click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(120); continue }
      if (!(await page.locator(fresh).count())) break
      const q = await current(page, lv)
      asked++
      await page.waitForTimeout(350) // chờ bảng trượt vào xong
      const over = (await page.evaluate(`(() => { const p = document.querySelector('.panel-body'); const wide = [...document.querySelectorAll('.choice, .token, .code .line, .prompt, .pipe li, .chips > *')].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1) }); return [p.scrollHeight - p.clientHeight, wide] })()`)) as [number, boolean]
      if (over[0] > 90) notes.add(`${q.id} cuộn ${over[0]}px`)
      if (over[1]) notes.add(`${q.id} tràn ngang`)
      await answer(page, q)
      await page.locator('.verdict').waitFor()
      if (!(await page.locator('.verdict-ok').count())) notes.add(`${q.id} ĐÁP ÁN BỊ CHẤM SAI`)
      await page.locator('.go-next').click({ timeout: 2000 }).catch(() => {})
      await page.locator('.verdict').waitFor({ state: 'detached' })
    }
    if (!(await page.locator('.results, .battle-finale').count())) notes.add(`${mode}: không tới được cuối`)
  }
  if (!stamped) notes.add('không gặp Đóng Dấu')
  await page.close()
  console.log(`${id} ${asked} câu`, [...notes].join(' · ') || 'ổn')
}
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 4) }, async () => {
  for (let l = queue.shift(); l; l = queue.shift()) await run(l.id).catch((e: Error) => console.log(l!.id, 'HỎNG', e.message.split('\n').slice(0, 4).join(' ')))
}))
await browser.close()
