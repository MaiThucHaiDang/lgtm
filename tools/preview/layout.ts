/** Soi bố cục mọi câu ở mọi trạng thái: code tràn ngang, câu hỏi phải cuộn, chữ bị cắt. tsx tools/preview/layout.ts [thư mục ảnh] */
import { chromium } from '@playwright/test'
import { catalog } from '../../src/content'
import basics from '../../src/content/basics'

const out = process.argv[2]
const browser = await chromium.launch()
const levels = await Promise.all(catalog.map((c) => c.load()))
const sizes = [[360, 800], [360, 640], [1280, 800]] as const
// Mỗi cỡ màn hình × mỗi nửa màn chơi là một trang riêng, chạy song song.
await Promise.all(sizes.flatMap((size) => levels.flatMap((level) => [0, 1].map((half) => [size, level, half] as const))).map(async ([[width, height], level, half]) => {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => console.log('LỖI', e.message))
  await page.goto('http://localhost:5199/#lab')
  {
    for (const q of [...level.minions, ...level.phases.flatMap((p) => p.pool), ...level.school.flatMap((c) => c.questions), ...(level.id === '13-05' ? basics.questions : [])].filter((_, i) => i % 2 === half)) {
      for (const mode of ['ask', 'right', 'wrong']) {
        await page.evaluate((h) => { location.hash = h }, `lab/${level.id}/${q.id}/${mode}`)
        await page.locator(mode === 'ask' ? '.question:not(:has(+ .verdict))' : '.verdict').waitFor()
        await page.locator('.prompt', { hasText: q.prompt }).waitFor()
        await page.waitForTimeout(mode === 'ask' ? 60 : 350)
        const bad = await page.evaluate(() => {
          const list: string[] = []
          const body = document.querySelector('.panel-body')!
          const more = body.scrollHeight - body.clientHeight
          if (more > 2) list.push(`cuộn ${more}px`)
          for (const el of document.querySelectorAll<HTMLElement>('.code, .choice, .token, .pipe, .chip, .go, .reveal, .panel-head')) if (el.scrollWidth > el.clientWidth + 1) list.push(`${el.className} tràn ngang ${el.scrollWidth - el.clientWidth}px`)
          return list
        })
        if (bad.length) console.log(`${width}x${height} ${q.id} ${q.kind} ${mode}: ${bad.join('; ')}`)
        if (out && (bad.length || mode === 'wrong') && width === 360 && height === 800) await page.screenshot({ path: `${out}/${q.id}-${mode}.png` })
      }
    }
  }
}))
await browser.close()
