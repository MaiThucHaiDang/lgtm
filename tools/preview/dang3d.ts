/** Ghép dáng của nhiều boss 3D thành một tấm: thở, gồng, vung, trúng đòn. `URL=http://localhost:4195 npx tsx tools/preview/dang3d.ts <ảnh ra.png> <rig,rig,...> [cảnh]` */
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const [out = 'dang.png', rigs = 'knight', place = 'castle'] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('LỖI', e.message))
const rows: string[] = []
for (const rig of rigs.split(',')) {
  await page.goto(`${process.env['URL'] ?? 'http://localhost:4195'}/tools/preview/arena3d.html?rig=${rig}&place=${place}`)
  await page.waitForFunction('window.ready || window.failed', null, { timeout: 60_000 })
  // Dừng vòng lặp thật rồi tự đẩy từng khung, để dáng nào cũng chụp đúng lúc căng nhất.
  rows.push(await page.evaluate(`(() => {
    const a = arena, p = a.boss.pose
    a.skipIntro(); cancelAnimationFrame(a.raf); a.loop = () => {}
    const run = (n) => { for (let i = 0; i < n; i++) a.frame(16) }
    const c = document.createElement('canvas'); c.width = 260 * 7; c.height = 260
    const g = c.getContext('2d'); let x = 0
    const snap = (name) => { a.frame(1); g.drawImage(a.gl.domElement, 60, 20, 340, 340, x, 0, 260, 260); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText('${rig} ' + name, x + 6, 16); x += 260 }
    run(90); snap('thở 1'); run(70); snap('thở 2')
    a.play({ type: 'ask' }, null); a.setTension(.5); run(40); snap('gồng nửa'); a.setTension(1); run(50); snap('gồng hết')
    void a.takeHit(null); run(8); snap('vung'); run(6); snap('trúng người chơi'); run(90)
    a.boss.pose.hurt = 1; run(8); snap('bị đánh')
    return c.toDataURL('image/jpeg', .85)
  })()`))
}
const sheet = await page.evaluate(`(async (list) => {
  const im = await Promise.all(list.map((s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = s })))
  const c = document.createElement('canvas'); c.width = im[0].width; c.height = im.length * 260
  im.forEach((i, k) => c.getContext('2d').drawImage(i, 0, k * 260)); return c.toDataURL('image/jpeg', .85)
})(${JSON.stringify(rows)})`) as string
writeFileSync(out, Buffer.from(sheet.split(',')[1]!, 'base64'))
await browser.close()
