/** Soi sân khấu 3D: `URL=http://localhost:4195 npx tsx tools/preview/arena3d.ts <thư mục> <rig> <cảnh> [cỡ] [các cảnh: dung,don,trung,dau,combo,vo,linh,mo,chet,thua]`. `DONG='...'` đổi dòng code lúc thắng. */
import { chromium } from '@playwright/test'

const [out = '.', rig = 'knight', place = 'castle', size = '720x600', shots = 'dung', suit = ''] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number) as [number, number]
const browser = await chromium.launch({ args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
page.on('pageerror', (e) => console.log('LỖI', e.message))
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall/.test(m.text()) && console.log(m.type(), m.text().slice(0, 900)))
await page.goto(`${process.env['URL'] ?? 'http://localhost:4195'}/tools/preview/arena3d.html?rig=${rig}&place=${place}&suit=${suit}`)
await page.waitForFunction('window.ready || window.failed', null, { timeout: 60_000 })
const go = (js: string) => page.evaluate(js)
const shot = (n: string) => page.screenshot({ path: `${out}/3d-${rig}-${place}-${width}-${n}.png` })
await go('arena.skipIntro()')
await page.waitForTimeout(1200)
for (const s of shots.split(',')) {
  if (s === 'dung') await shot(s)
  if (s === 'don') { await go(`arena.play({ type: 'ask' }, null); arena.setTension(.8)`); await page.waitForTimeout(700); await shot(s) }
  if (s === 'trung') { await go(`arena.play({ type: 'ask' }, null); arena.setTension(.5); setTimeout(() => arena.play({ type: 'hit', answer: { choice: 'a' }, damage: 24, crit: true, combo: 6 }, null), 300)`); await page.waitForTimeout(840); await shot(s); await page.waitForTimeout(1200) }
  if (s === 'dau') { await go(`arena.play({ type: 'ask' }, null); arena.setTension(1); setTimeout(() => arena.play({ type: 'hurt', answer: null }, null), 300)`); await page.waitForTimeout(700); await shot(s); await page.waitForTimeout(900) }
  if (s === 'vo') { await go(`arena.play({ type: 'phase-break', index: 0 }, null)`); await page.waitForTimeout(1100); await shot(s); await page.waitForTimeout(1500) }
  if (s === 'linh') { await go(`arena.play({ type: 'banner', stage: 'minions', index: 0 }, null); arena.play({ type: 'ask' }, null); arena.boss.pose.away = 1; arena.minionOn || arena.spawnMinion(); arena.setTension(.4)`); await page.waitForTimeout(1500); await shot(s); await go('arena.dropMinion(); arena.boss.pose.away = 0'); await page.waitForTimeout(900) }
  if (s === 'mo') { await go('arena.boss.pose.enter = 0; void arena.playIntro()'); await page.waitForTimeout(700); await shot('mo1'); await page.waitForTimeout(700); await shot('mo2'); await page.waitForTimeout(2000) }
  if (s === 'thua') { await go(`arena.play({ type: 'defeat' }, null)`); await page.waitForTimeout(1000); await shot('thua1'); await page.waitForTimeout(3200); await shot('thua2') }
  if (s === 'combo') { await go(`arena.setCombo(6)`); await page.waitForTimeout(900); await shot('combo6'); await go(`arena.setCombo(12)`); await page.waitForTimeout(900); await shot('combo12'); await go(`arena.setCombo(0)`) }
  if (s === 'chet') { await go(`void arena.playVictory(${JSON.stringify(process.env['DONG'] ?? 'return res.status(404)')})`); await page.waitForTimeout(900); await shot('chet1'); await page.waitForTimeout(2900); await shot('chet2') }
}
console.log(await go(`new Promise((done) => { let n = 0; const s = performance.now(); requestAnimationFrame(function f() { n++; performance.now() - s < 1500 ? requestAnimationFrame(f) : done(Math.round(n / 1.5) + ' fps, mức ' + arena.level + ', ' + arena.gl.info.render.calls + ' lần vẽ cuối, ' + arena.gl.info.memory.textures + ' ảnh') }) })`))
await browser.close()
