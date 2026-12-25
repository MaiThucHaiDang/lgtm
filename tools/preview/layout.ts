/**
 * Soi bố cục mọi câu: câu nào phải cuộn mới thấy hết đáp án, khối nào tràn ngang.
 * tsx tools/preview/layout.ts [thư mục ảnh] [cỡ, vd 360x800,740x360] [ask,right,wrong] [số ảnh chụp mỗi cỡ]
 */
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'

const [out, wanted = '360x800,360x640,740x360,960x552,1280x800', modes = 'ask', most = '6'] = process.argv.slice(2)
const url = process.env['URL'] ?? 'http://localhost:4195'
const browser = await chromium.launch()
const levels = await Promise.all(catalog.map((c) => c.load()))
const sizes = wanted.split(',')
const work = sizes.flatMap((size) => levels.map((level) => ({ size, level })))
const sum: Record<string, { n: number; scroll: number; far: number; wide: number; shots: number }> = {}
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let job = work.shift(); job; job = work.shift()) {
    const { size, level } = job
    const [width, height] = size.split('x').map(Number) as [number, number]
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', (e) => console.log('LỖI', e.message))
    await page.goto(`${url}/#lab`)
    for (const q of [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions)]) {
      for (const mode of modes.split(',')) {
        await page.evaluate((h) => { location.hash = h }, `lab/${level.id}/${q.id}/${mode}`)
        await page.locator(mode === 'ask' ? '.question:not(:has(+ .verdict))' : '.verdict').waitFor()
        await page.locator('.prompt', { hasText: q.prompt }).waitFor()
        await page.waitForTimeout(mode === 'ask' ? 40 : 350)
        const bad = await page.evaluate(() => {
          const body = document.querySelector('.panel-body')!
          const list: string[] = []
          for (const el of document.querySelectorAll<HTMLElement>('.code, .choice, .token, .pipe, .chip, .go, .reveal, .panel-head')) if (el.scrollWidth > el.clientWidth + 1) list.push(`${el.className} tràn ngang ${el.scrollWidth - el.clientWidth}px`)
          return { more: body.scrollHeight - body.clientHeight, list }
        })
        const s = (sum[`${size} ${mode}`] ??= { n: 0, scroll: 0, far: 0, wide: 0, shots: 0 })
        s.n++
        if (bad.more > 2) s.scroll++
        if (bad.more > 60) s.far++
        if (bad.list.length) s.wide++
        if (bad.more > 60 || bad.list.length) {
          console.log(`${size} ${q.id} ${q.kind} ${mode}: ${[bad.more > 2 ? `cuộn ${bad.more}px` : '', ...bad.list].filter(Boolean).join('; ')}`)
          if (out && s.shots++ < Number(most)) await page.screenshot({ path: `${out}/${size}-${q.id}-${mode}.png` })
        }
      }
    }
    await page.close()
  }
}))
for (const [k, s] of Object.entries(sum)) console.log(`TỔNG ${k}: ${s.n} câu, ${s.scroll} câu phải cuộn, ${s.far} câu khuất trên 60px, ${s.wide} câu tràn ngang`)
await browser.close()
