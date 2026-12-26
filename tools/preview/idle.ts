/** Đo luồng chính bận bao nhiêu khi trang đứng yên, CPU chậm 4 lần: `URL=… npx tsx tools/preview/idle.ts [css tắt thử …]` */
import { chromium } from '@playwright/test'
import { enterGame } from '../../tests/e2e/nav'

const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 })
await page.goto(process.env['URL'] ?? 'http://localhost:4190/')
await enterGame(page)
const cdp = await page.context().newCDPSession(page)
await cdp.send('Performance.enable')
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
async function measure(name: string) {
  await page.waitForTimeout(1500)
  const a = await read()
  await page.waitForTimeout(4000)
  const b = await read()
  const part = (k: string) => `${Math.round(((b[k]! - a[k]!) / 4) * 100)}%`
  console.log(`${name}: bận ${part('TaskDuration')} (kiểu ${part('RecalcStyleDuration')}, bố cục ${part('LayoutDuration')}, script ${part('ScriptDuration')})`)
}
await measure('Nhà')
for (const css of process.argv.slice(2)) {
  const tag = await page.addStyleTag({ content: css })
  await measure(css.slice(0, 60))
  await tag.evaluate((el) => (el as Element).remove())
}
for (const tab of ['Màn', 'Phòng', 'Tiệm']) { await page.locator('.tabs button', { hasText: tab }).click(); await measure(tab) }
await browser.close()
