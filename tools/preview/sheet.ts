/** Ghép nhiều ảnh thành một tờ để soi cùng lúc: tsx tools/preview/sheet.ts ra.png [cot=6] [nen=#1a1430] a.png b.webp … */
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { chromium } from '@playwright/test'

const [out, ...rest] = process.argv.slice(2)
const opt = (k: string, d: string) => rest.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1) ?? d
const files = rest.filter((a) => !/^(cot|nen|rong)=/.test(a))
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: +opt('rong', '1200'), height: 200 } })
await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${opt('cot', '6')},1fr);gap:6px;background:${opt('nen', '#3a3550')};font:12px sans-serif;color:#fff">${files
  .map((f) => `<figure style="margin:0"><img style="width:100%" src="data:image/${extname(f).slice(1)};base64,${readFileSync(f).toString('base64')}"><figcaption>${basename(f)}</figcaption></figure>`)
  .join('')}</body>`)
await page.screenshot({ path: out!, fullPage: true })
await browser.close()
