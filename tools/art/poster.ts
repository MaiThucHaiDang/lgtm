/** Ghép tranh tháp từ cảnh nền và boss dựng sẵn: tsx tools/art/poster.ts <thư mục nháp của ART_DRAFT> [rig …, bỏ trống là làm hết] */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { catalog, worldById } from '../../src/content'
import { ENGLISH, listenLevels } from '../../src/content/english'

const art = new URL('../../src/arena/art/', import.meta.url).pathname
const data = (f: string) => `data:image/${f.endsWith('png') ? 'png' : 'webp'};base64,${readFileSync(f).toString('base64')}`
// Vùng ảnh nháp [x, y, rộng, cao], phần lấy dùng, và điểm chạm đất của boss.
const HUMAN = { box: [-60, -60, 600, 500], use: [-60, -60, 600, 500], foot: [240, 420] }
const RIGS: Record<string, typeof HUMAN> = {
  centipede: { box: [0, -20, 820, 480], use: [0, -20, 510, 480], foot: [260, 400] },
  leech: { box: [60, -60, 760, 540], use: [60, -60, 440, 540], foot: [270, 440] },
}
const wanted = [...new Set([...catalog.map((l) => `${l.rig}-${worldById(l.world).scene}`), ...listenLevels.map((l) => `${l.rig}-${ENGLISH.scene}`)])]
mkdirSync(`${art}posters`, { recursive: true })
// Tranh không màn nào dùng nữa thì bỏ.
for (const f of readdirSync(`${art}posters`)) if (!wanted.includes(f.replace('.webp', ''))) rmSync(`${art}posters/${f}`)
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 900, height: 800 } })
for (const name of wanted) {
  const [rig, place] = name.split('-') as [string, string]
  if (process.argv.length > 3 && !process.argv.slice(3).includes(rig)) continue
  const r = RIGS[rig] ?? HUMAN
  const layers = [0, 1, 2, 3].map((i) => data(`${art}places/${place}-${i}.webp`))
  const boss = data(`${process.argv[2]}/${rig}-trong.png`)
  const out = await page.evaluate(async ({ layers, boss, r }) => {
    const pics = [...layers, boss].map((src) => Object.assign(new Image(), { src }))
    for (const p of pics) await p.decode()
    const c = document.createElement('canvas')
    c.width = 900; c.height = 800
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    for (const p of pics.slice(0, -1)) g.drawImage(p, -100, -60, 1000, 900)
    const img = pics.at(-1)!
    const k = img.width / r.box[2]!
    const s = 1.42
    const [x, y, w, h] = r.use as [number, number, number, number]
    g.drawImage(img, (x - r.box[0]!) * k, (y - r.box[1]!) * k, w * k, h * k, 540 + (x - r.foot[0]!) * s, 730 + (y - r.foot[1]!) * s, w * s, h * s)
    return c.toDataURL('image/webp', 0.86).split(',')[1]!
  }, { layers, boss, r })
  writeFileSync(`${art}posters/${name}.webp`, Buffer.from(out, 'base64'))
}
await browser.close()
