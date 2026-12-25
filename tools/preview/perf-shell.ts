/** Đo khung hình của năm trang chính trên máy yếu giả lập (CPU chậm 4 lần): `URL=… npx tsx tools/preview/perf-shell.ts` */
import { chromium } from '@playwright/test'
import { enterGame } from '../../tests/e2e/nav'

const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, hasTouch: true })
await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 })
await page.goto(process.env['URL'] ?? 'http://localhost:5173/')
page.on("pageerror", (e) => console.log("ERR", e.message)); await enterGame(page)
await page.locator('.home').waitFor()
await page.waitForTimeout(2500)
const measure = async (name: string, act: () => Promise<unknown>, ms = 1200) => {
  // Viết thành chuỗi: tsx chèn hàm phụ của nó vào mã, trang web không có hàm đó.
  const got = page.evaluate(`new Promise((done) => {
    const gaps = []; let last = performance.now(); const end = last + ${ms}
    requestAnimationFrame(function loop(t) { gaps.push(t - last); last = t; if (t < end) requestAnimationFrame(loop); else done(gaps.slice(1)) })
  })`) as Promise<number[]>
  await act()
  const g = (await got).sort((a, b) => a - b)
  console.log(name.padEnd(22), `${Math.round((g.length / ms) * 1000)} khung/giây`, `p95 ${g[Math.floor(g.length * 0.95)]!.toFixed(0)} ms`, `chậm nhất ${g.at(-1)!.toFixed(0)} ms`)
}
const tab = (n: string) => page.locator('.tabs button', { hasText: n }).click()
await measure('Nhà đứng yên', async () => {})
await measure('Nhà → Màn', () => tab('Màn'))
await measure('Bản đồ đứng yên', async () => {})
await measure('Sang trang kế', () => page.locator('.scrub-next').click())
const box = (await page.locator('.scrub-track').boundingBox())!
await measure('Kéo chấm qua 18 trang', async () => {
  await page.mouse.move(box.x + 20, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 4, box.y + 20, { steps: 50 })
  await page.mouse.up()
}, 1800)
await measure('Màn → Phòng', () => tab('Phòng'))
await measure('Phòng → Tiệm', () => tab('Tiệm'))
await measure('Tiệm → Hạng', () => tab('Hạng'))
await measure('Hạng → Nhà', () => tab('Nhà'))
await tab('Phòng')
await measure('Phòng → Huy Chương', () => page.locator('[data-room="medals"]').click())
await measure('Cuộn hết các tủ', () => page.evaluate("(async () => { const h = document.querySelector('.hall'); const s = performance.now(); while (performance.now() - s < 2500) { h.scrollTop = (h.scrollHeight - h.clientHeight) * (performance.now() - s) / 2500; await new Promise(requestAnimationFrame) } })()"), 2500)
await browser.close()
