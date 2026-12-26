import type { Page } from '@playwright/test'
import { stopOf, stops } from '../../src/ui/journey'

/** Từ trang chính tới một màn, bằng đúng những chỗ người chơi bấm: tab Màn, rồi chạm vào chấm của màn lớn. */
export async function toLevel(page: Page, id: string): Promise<void> {
  const node = page.locator(`[data-level="${id}"], [data-listen="${id}"]`)
  await toMap(page, stopOf(id))
  await node.waitFor()
}
export async function openLevel(page: Page, id: string): Promise<void> {
  await toLevel(page, id)
  await page.locator(`[data-level="${id}"], [data-listen="${id}"]`).click()
}
export async function toMap(page: Page, index: number): Promise<void> {
  const tab = page.locator('.tabs button', { hasText: 'Màn' })
  await tab.waitFor()
  if (!(await page.locator('.map').count())) await tab.click()
  const track = page.locator('.scrub-track')
  await track.waitFor()
  const box = (await track.boundingBox())!
  const half = 20
  await track.click({ position: { x: half + (index / (stops.length - 1)) * (box.width - half * 2), y: box.height / 2 } })
  await page.locator(`.page:nth-child(${index + 1}):not([inert])`).waitFor()
}
/** Vào một phòng ở tab Phòng. */
export async function toRoom(page: Page, room: string): Promise<void> {
  await page.locator('.tabs button', { hasText: 'Phòng' }).click()
  await page.locator(`[data-room="${room}"]`).click()
}
/** Chạm màn tiêu đề; chưa có tài khoản thì bấm Để sau, máy mới thì còn phải chọn 2D hay 3D. */
export async function enterGame(page: Page, kind = process.env['KIND'] ?? '2d'): Promise<void> {
  await page.locator('.title').click()
  await page.locator('.signin, .pick, .tabs').first().waitFor()
  if (await page.locator('.signin').count()) {
    // Chờ như tay người, kẻo cú bấm rơi vào lúc màn đang chuyển.
    await page.locator('.signin-skip').click()
    await page.locator('.pick, .tabs').first().waitFor()
  }
  if (await page.locator('.pick').count()) await page.locator(`[data-pick="${kind}"]`).click()
  await page.locator('.tabs').waitFor()
}
