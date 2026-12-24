/** Làm trọn một đề thi thử (sai vài câu, bỏ trống vài câu) và chụp cả trang Tiến độ: tsx tools/preview/exam.ts 360x800 out/ */
import { chromium } from '@playwright/test'

const [size = '360x800', out = '.'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => console.log('LỖI', e.message))
const shot = async (n: string, fullPage = false) => { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/e-${width}-${n}.png`, fullPage }) }
const wide = async (where: string) => { const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 1) console.log(`${width} ${where}: tràn ngang ${x}px`) }
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.locator('.title').waitFor()
await page.waitForTimeout(500)
await page.evaluate(`new Promise((done) => { const r = indexedDB.open('lgtm', 1); r.onsuccess = () => { const t = r.result.transaction('save', 'readwrite'); const rec = { stars: 2, wins: 1, lossStreak: 0, bestCombo: 3, seconds: 9, learned: 1 }; t.objectStore('save').put({ version: 1, coins: 120, basics: true, cards: { 'auth.roles': { box: 1, due: 0, seen: 3, wrong: 2 }, 'auth.owner': { box: 4, due: 9e15, seen: 5, wrong: 0 }, 'express.middleware-order': { box: 2, due: 0, seen: 3, wrong: 1 } }, seen: [], settings: {}, exams: [{ at: 1, score: 5.5 }, { at: 2, score: 7 }], levels: { '13-05': rec, '09-02': rec } }, 'main'); t.oncomplete = () => done(null) } })`)
await page.reload()
await page.locator('.title').click()
await page.getByRole('button', { name: 'Đề thi thử' }).scrollIntoViewIfNeeded()
await shot('0-thap')
await page.getByRole('button', { name: 'Đề thi thử' }).click()
await shot('1-cua')
await page.getByRole('button', { name: 'Bóc đề' }).click()
await page.locator('.exam-nav').waitFor()
const seen = new Set<string>()
for (let i = 0; i < 20; i++) {
  await page.locator(`.exam-nav button >> nth=${i}`).click()
  await wide(`câu ${i + 1}`)
  const box = page.locator('.question')
  const kind = (await box.getAttribute('class'))!.split('question-')[1]!
  if (!seen.has(kind)) { seen.add(kind); await shot(`2-${kind}`, true) }
  if (i % 7 === 6) continue
  if (kind === 'spot') { await page.locator('.code [role=button], .code button').nth(1).click(); await box.locator('.go').click() }
  else if (kind === 'forge') { for (const t of await box.locator('.tokens .token').all()) if (await box.locator('.go').isDisabled()) await t.click(); await box.locator('.go').click() }
  else if (kind === 'order') await box.locator('.go').click()
  else for (let k = 0; k < (kind === 'oral' ? 3 : 1); k++) await box.locator('.choice').first().click()
}
await page.locator('.exam-nav button').first().click()
await shot('3-doi')
await page.getByRole('button', { name: 'Nộp bài' }).click()
await shot('4-hoi')
await page.getByRole('button', { name: 'Nộp bài' }).click()
await page.locator('.exam-score').waitFor()
await page.locator('.exam-wrong summary').first().click()
await page.locator('.exam-wrong summary').nth(4).click()
await wide('kết quả')
await shot('5-ket', true)
await page.getByRole('button', { name: 'Về tháp' }).click()
await page.getByRole('button', { name: /^Tiến độ/ }).click()
await page.locator('.prog-list').waitFor()
await wide('tiến độ')
await shot('6-tien-do', true)
await browser.close()
console.log(width, 'xong', [...seen].join(' '))
