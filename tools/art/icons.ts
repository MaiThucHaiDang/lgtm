/** Biểu tượng cài ứng dụng từ logo dựng 3D: tsx tools/art/icons.ts <thư mục nháp có logo-icon.png> */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const seal = `data:image/png;base64,${readFileSync(`${process.argv[2]}/logo-icon.png`).toString('base64')}`
const browser = await chromium.launch()
// Bản maskable chừa rìa rộng: Android cắt thành hình tròn, vuông bo góc tuỳ máy.
for (const [name, size, fill, clear] of [['icon-64', 64, 0.98, true], ['icon-192', 192, 0.9, false], ['icon-512', 512, 0.9, false], ['icon-maskable', 512, 0.68, false]] as const) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:${clear ? 'transparent' : 'radial-gradient(circle at 50% 42%,#26306e,#0b1024 72%)'}"><img src="${seal}" style="width:${fill * 100}%;height:${fill * 100}%;object-fit:contain;filter:drop-shadow(0 ${size * 0.02}px ${size * 0.03}px #000a)">`)
  await page.screenshot({ path: `public/${name}.png`, omitBackground: clear })
  await page.close()
}
await browser.close()
