/** Dò chữ trong tranh bị vật khác che hoặc lòi ra ngoài khung: tsx tools/preview/covered.ts 09-05 13-04 … (bỏ trống là mọi màn) */
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'

const ids = process.argv.length > 2 ? process.argv.slice(2) : catalog.map((l) => l.id)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1900, height: 5000 }, reducedMotion: 'reduce' })
let total = 0
for (const id of ids) {
  await page.goto(`${process.env.URL ?? 'http://localhost:5199/'}?${id}#lab/${id}/tranh`)
  await page.locator('.lab-pics .scene').first().waitFor()
  await page.addStyleTag({ content: '.scene, .scene * { pointer-events: auto !important; animation: none !important }' })
  await page.waitForTimeout(150)
  const bad = (await page.evaluate(`[...document.querySelectorAll('.lab-pics figure')].flatMap((f) => {
    const frame = f.querySelector('svg').getBoundingClientRect()
    return [...f.querySelectorAll('text')].flatMap((t) => {
      const b = t.getBoundingClientRect()
      if (b.width < 6) return []
      const pts = [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => [b.left + b.width * k, b.top + b.height / 2])
      const out = b.left < frame.left + 1 || b.right > frame.right - 1 || b.top < frame.top || b.bottom > frame.bottom
      const hidden = pts.filter(([x, y]) => { const top = document.elementFromPoint(x, y); if (!top || top === t || t.contains(top) || top.textContent === t.textContent) return false; return !!(t.compareDocumentPosition(top) & 4) }).length
      return hidden >= 1 || out ? [f.querySelector('figcaption').textContent + ': «' + t.textContent + '» ' + (out ? 'lòi khung' : 'bị che ' + hidden + '/5')] : []
    })
  })`)) as string[]
  total += bad.length
  for (const b of bad) console.log(id, b)
}
console.log(total, 'chỗ')
await browser.close()
