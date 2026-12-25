/** Nén mô hình do glb.py xuất ra: ảnh webp, lưới meshopt. `npx tsx tools/art/glb.ts <thư mục ART_GLB> [tên …]` */
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, textureCompress, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const [from = '', ...only] = process.argv.slice(2)
const out = new URL('../../src/arena3d/models/', import.meta.url).pathname
mkdirSync(out, { recursive: true })
await MeshoptEncoder.ready
await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
// Nhân vật chính và boss được nhìn gần; lính bé thì ảnh nhỏ là đủ.
const small = (name: string) => /^(minion|player|suit)/.test(name)
for (const name of readdirSync(`${from}/tam`).filter((n) => !only.length || only.includes(n))) {
  const doc = await io.read(`${from}/tam/${name}/${name}.glb`)
  // Điểm xoay do khung xương trong game đặt; để node ở gốc thì bước nén chỉ còn thêm phép giãn của riêng nó.
  for (const n of doc.getRoot().listNodes()) n.setTranslation([0, 0, 0])
  const max = small(name) ? 1024 : 2048
  await doc.transform(
    dedup(), prune(), weld(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColor/, quality: 82, resize: [max, max] }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normal/, quality: 86, resize: [max * 0.75, max * 0.75] }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^(metallicRoughness|occlusion)/, quality: 78, resize: [max / 2, max / 2] }),
    textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^emissive/, quality: 84, resize: [max / 2, max / 2] }),
    meshopt({ encoder: MeshoptEncoder, level: 'high' }),
  )
  await io.write(`${out}${name}.glb`, doc)
  console.log(name.padEnd(14), `${Math.round(statSync(`${out}${name}.glb`).size / 1024)} KB`, doc.getRoot().listTextures().map((t) => `${t.getSize()?.[0]}:${Math.round(t.getImage()!.byteLength / 1024)}`).join(' '))
}
