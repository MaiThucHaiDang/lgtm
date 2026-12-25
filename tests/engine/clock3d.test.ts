import { expect, it } from 'vitest'
import { Clock } from '../../src/arena3d/clock'

const run = async (c: Clock, ms: number) => { for (let t = 0; t < ms; t += 16) { c.tick(16); await Promise.resolve() } }

it('hai cú lắc máy quay chen nhau vẫn về đúng chỗ nghỉ', async () => {
  const c = new Clock(), cam = { push: 0, side: 0 }
  void c.tween(cam, { push: 0.2, side: 1 }, 260, { back: 420 })
  await run(c, 150)
  void c.tween(cam, { push: 0.1 }, 170, { back: 120 })
  await run(c, 90)
  void c.tween(cam, { push: 0.3 }, 170, { back: 120 })
  await run(c, 1500)
  expect(cam.push).toBeCloseTo(0, 5)
  expect(cam.side).toBeCloseTo(0, 5)
})

it('cú lắc chen vào giữa lúc máy đang bay tới chỗ mới thì về chỗ mới', async () => {
  const c = new Clock(), cam = { push: 0.4 }
  void c.tween(cam, { push: 0 }, 2000)
  await run(c, 300)
  void c.tween(cam, { push: 0.2 }, 100, { back: 100 })
  await run(c, 2500)
  expect(cam.push).toBeCloseTo(0, 5)
})
