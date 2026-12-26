import { expect, test, type Page } from '@playwright/test'
import { catalog, worlds } from '../../src/content'
import basics from '../../src/content/basics'
import { lessonLevel } from '../../src/engine/lesson'
import { answer, current } from './bot'
import { enterGame, openLevel, toLevel, toMap, toRoom } from './nav'

const fresh = '.question:not(:has(+ .verdict))'

/** Ba màn dùng để thử, theo id chứ không theo chỗ đứng trong tháp. */
const IDS = ['09-02', '11-02', '13-05'] as const
const entry = (index: number) => catalog.find((l) => l.id === IDS[index])!

async function enter(page: Page, index: number, way: 'Đánh thật' | 'Học' = 'Đánh thật') {
  await page.goto('./')
  await enterGame(page)
  await openLevel(page, IDS[index])
  await page.locator('.ways').getByRole('button', { name: way }).click()
  // Bấm liền trong 350 ms ở cùng một chỗ là chạm đúp, game cố ý bỏ qua: chờ như tay người.
  await page.waitForTimeout(400)
}

/** Đi tiếp sau lời giải thích. Máy chậm thì phải bấm lại. */
async function goOn(page: Page) {
  const verdict = page.locator('.verdict')
  while (await verdict.count()) await page.locator('.go-next').click({ timeout: 2000 }).catch(() => {})
}

test('mở game, thắng một màn, tải lại vẫn còn tiến độ', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const level = await entry(2).load()
  await enter(page, 2)
  for (let i = 0; i < level.briefing.length; i++) await page.locator('.briefing > .go').click()
  for (;;) {
    await page.locator(`${fresh}, .results, .battle-finale, .counter, .volley`).first().waitFor({ timeout: 30_000 })
    if (await page.locator('.volley').count()) { await page.locator('.bins button:enabled, .volley .go').first().click({ timeout: 2000 }).catch(() => {}); continue }
    if (await page.locator('.counter').count()) { await page.locator('.counter .choice:enabled, .counter .go').first().click({ timeout: 2000 }).catch(() => {}); continue }
    if (!(await page.locator(fresh).count())) break
    await answer(page, await current(page, level))
    await page.locator('.verdict-ok').waitFor()
    await goOn(page)
  }
  await expect(page.locator('.results h1')).toContainText('Đã hạ', { timeout: 30_000 })
  await expect(page.locator('.stars')).toHaveAttribute('aria-label', '3 sao')
  // Huy chương vừa được: treo vào phòng thì ô của boss đó sáng lên, các ô chưa đánh vẫn đen.
  await expect(page.locator('.won-medals')).toContainText('Huy chương Vàng')
  await page.getByRole('button', { name: 'Treo vào phòng' }).click()
  const peg = page.locator(`[data-medal="boss:${IDS[2]}"]`)
  await expect(peg).not.toHaveClass(/peg-on/)
  await page.locator('.tray').getByRole('button').last().click()
  await expect(peg).toHaveClass(/peg-on/, { timeout: 15_000 })
  await expect(page.locator('.tray')).toHaveCount(0, { timeout: 15_000 })
  await expect(page.locator(`[data-medal="boss:${IDS[0]}"]`)).not.toHaveClass(/peg-on/)
  await page.reload()
  await enterGame(page)
  await toLevel(page, IDS[2])
  await expect(page.locator(`[data-level="${IDS[2]}"]`).locator('.mini-stars')).toHaveAttribute('aria-label', '3 sao')
  await expect(page.locator('.purse')).not.toHaveText('0')
  await page.locator('.tabs button', { hasText: 'Phòng' }).click()
  await page.locator('[data-room="medals"]').click()
  await expect(peg).toHaveClass(/peg-on/)
  await page.goBack()
  // Thắng một trận là có việc xong trong nhiệm vụ ngày.
  await page.locator('.tabs button', { hasText: 'Nhà' }).click()
  await expect(page.locator('.home-quests .ring')).not.toHaveText('0')
  expect(errors).toEqual([])
})

test('gợi ý và tạm dừng giữ nguyên đồng hồ, nút Back không thoát trận', async ({ page }) => {
  await enter(page, 1)
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  await page.locator(fresh).waitFor()
  const bar = () => page.locator('.meter-time i').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a)
  await page.getByRole('button', { name: 'Gợi ý' }).click()
  await page.waitForTimeout(100)
  const before = await bar()
  await page.waitForTimeout(1200)
  expect(await bar()).toBeCloseTo(before, 3)
  await page.getByRole('button', { name: 'Quay lại đánh' }).click()
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Tạm dừng' })).toBeVisible()
  await page.getByRole('button', { name: 'Đánh tiếp' }).click()
  await expect(page.locator(fresh)).toBeVisible()
})

test('hết giờ mà bài đã làm đủ thì game nộp luôn, không mất tim', async ({ page }) => {
  const level = await entry(1).load()
  await enter(page, 1)
  await page.getByRole('button', { name: 'Bỏ qua' }).click()
  const left = new Set(['forge', 'spot', 'order'].filter((k) => [...level.minions, ...level.phases[0]!.pool].some((q) => q.kind === k)))
  expect(left).toContain('forge')
  while (left.has('forge')) {
    await page.locator(`${fresh}, .counter, .volley`).first().waitFor({ timeout: 30_000 })
    if (await page.locator('.volley').count()) { await page.locator('.bins button:enabled, .volley .go').first().click({ timeout: 2000 }).catch(() => {}); continue }
    if (await page.locator('.counter').count()) { await page.locator('.counter .choice:enabled, .counter .go').first().click({ timeout: 2000 }).catch(() => {}); continue }
    const q = await current(page, level)
    const wait = left.delete(q.kind)
    await answer(page, q, true, !wait)
    await page.locator('.verdict-ok').waitFor({ timeout: 90_000 })
    if (wait) await expect(page.locator('.verdict h3')).toHaveText('Hết giờ, mà vẫn đúng!')
    if (wait && process.env['ANH']) await page.screenshot({ path: `${process.env['ANH']}/het-gio-${q.kind}-${page.viewportSize()!.width}.png` })
    // Đúng rồi thì lời giải vẫn nằm đó cho tới khi bấm, không tự qua câu.
    if (wait && !left.has('forge')) { await page.waitForTimeout(9000); await expect(page.locator('.verdict-ok')).toBeVisible() }
    await goOn(page)
  }
})

const readStory = async (page: Page) => {
  await page.locator('.story').waitFor()
  while (await page.locator('.story').count()) await page.locator('.story footer .go').click({ timeout: 2000 }).catch(() => {})
}

test('người mới: đọc truyện, tra từ, trả lời sai vẫn học tiếp, rồi hiểu bài', async ({ page }) => {
  const level = lessonLevel(await entry(2).load(), basics)
  await enter(page, 2, 'Học')
  await page.locator('.story footer .go').click()
  await page.locator('.term').first().click()
  await page.getByRole('button', { name: 'Hiểu rồi!' }).click()
  await expect(page.locator('.word')).toHaveCount(0)
  let first = true
  for (;;) {
    await page.locator(`${fresh}, .story, .results, .battle-finale`).first().waitFor({ timeout: 30_000 })
    if (await page.locator('.story').count()) { await readStory(page); continue }
    if (!(await page.locator(fresh).count())) break
    await answer(page, await current(page, level), !first)
    await page.locator(first ? '.verdict-bad' : '.verdict-ok').waitFor()
    if (first) await expect(page.locator('.heart-lost')).toHaveCount(0)
    first = false
    await goOn(page)
  }
  await expect(page.locator('.results h1')).toHaveText('Bạn hiểu bài rồi!', { timeout: 30_000 })
  await page.getByRole('button', { name: 'Về bản đồ' }).click()
  await expect(page.locator(`[data-level="${IDS[2]}"]`)).toContainText('Đã học')
  await page.locator('.tabs button', { hasText: 'Nhà' }).click()
  await expect(page.locator('.hero-go')).toContainText('Học tiếp')
})

const savedName = (page: Page) => page.evaluate(() => new Promise<string>((done) => {
  const open = indexedDB.open('lgtm', 1)
  open.onsuccess = () => {
    const get = open.result.transaction('save').objectStore('save').get('main')
    get.onsuccess = () => { open.result.close(); done((get.result as { nick?: string })?.nick ?? '') }
  }
}))
const savedChapter = (page: Page, id: string) => page.evaluate((key) => new Promise<number>((done) => {
  const open = indexedDB.open('lgtm', 1)
  open.onsuccess = () => {
    const get = open.result.transaction('save').objectStore('save').get('main')
    get.onsuccess = () => { open.result.close(); done((get.result as { levels?: Record<string, { chapter?: number }> })?.levels?.[key]?.chapter ?? 0) }
  }
}), id)

test('bỏ dở giữa chừng thì lần sau học tiếp đúng chương', async ({ page }) => {
  const level = lessonLevel(await entry(1).load(), basics)
  await enter(page, 1, 'Học')
  await readStory(page)
  for (const _ of basics.questions) {
    await page.locator(fresh).waitFor()
    await answer(page, await current(page, level))
    await goOn(page)
  }
  await readStory(page)
  for (const _ of level.school[1]!.questions) {
    await page.locator(fresh).waitFor()
    await answer(page, await current(page, level))
    await goOn(page)
  }
  await expect(page.locator('.story-title b')).toHaveText(level.school[2]!.title)
  // Máy chậm thì chữ hiện ra trước khi bản lưu ghi xong: đợi ghi xong rồi mới tải lại.
  await expect.poll(() => savedChapter(page, IDS[1])).toBe(1)
  await page.reload()
  await enterGame(page)
  await expect(page.locator('.hero-go')).toContainText('Đang học dở')
  await toLevel(page, IDS[1])
  await expect(page.locator(`[data-level="${IDS[1]}"]`)).toContainText('Đang học dở')
  await openLevel(page, IDS[1])
  await page.locator('.ways').getByRole('button', { name: 'Học tiếp' }).click()
  await expect(page.locator('.story-title b')).toHaveText(level.school[2]!.title)
})

test('vào nhầm thì thoát được: ở màn ra mắt, giữa truyện, giữa câu học', async ({ page }) => {
  const out = async () => {
    await page.getByRole('button', { name: 'Cài đặt và thoát' }).click()
    await expect(page.getByRole('dialog', { name: 'Tạm dừng' })).toBeVisible()
    await page.getByRole('button', { name: 'Thoát', exact: true }).click()
    await expect(page.locator('.home, .map').first()).toBeVisible()
  }
  await page.goto('./')
  await enterGame(page)
  await openLevel(page, IDS[0])
  await page.locator('.stagecard h1').waitFor()
  await out()
  await openLevel(page, IDS[1])
  await page.locator('.ways').getByRole('button', { name: 'Học' }).click()
  await page.locator('.story').waitFor()
  await out()
  await openLevel(page, IDS[1])
  await page.locator('.ways').getByRole('button', { name: 'Học' }).click()
  await readStory(page)
  await page.locator(fresh).waitFor()
  await out()
})

test('bản 3D: vào trận, đang đánh thì thoát, vào lại được, không lỗi', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await enterGame(page, '3d')
  const leave = async () => {
    await page.getByRole('button', { name: 'Cài đặt và thoát' }).click()
    await page.getByRole('button', { name: 'Thoát', exact: true }).click()
    await expect(page.locator('.home, .map').first()).toBeVisible()
  }
  await openLevel(page, IDS[1])
  await page.locator('.stagecard h1').waitFor({ timeout: 90_000 })
  await expect(page.locator('.canvas canvas')).toHaveAttribute('data-engine', /three/)
  await leave()
  await openLevel(page, IDS[1])
  await page.locator('.ways').getByRole('button', { name: 'Đánh thật' }).click({ timeout: 90_000 })
  while (await page.locator('.briefing > .go').count()) await page.locator('.briefing > .go').click()
  await page.locator(fresh).waitFor({ timeout: 60_000 })
  await leave()
  expect(errors).toEqual([])
})

test('tải thiếu file thì hiện màn cứu hộ chứ không đen màn hình', async ({ page }) => {
  await page.route(/BattleScreen|Meter-/, (r) => r.abort())
  await page.goto('./')
  await enterGame(page)
  await openLevel(page, IDS[2]).catch(() => {})
  // Lần đầu game tự tải lại; bấm vào lần nữa vẫn hỏng thì phải nói rõ.
  await page.locator('.title, .rescue').first().waitFor()
  if (!(await page.locator('.rescue').count())) {
    await enterGame(page)
    await openLevel(page, IDS[2])
  }
  await expect(page.locator('.rescue')).toContainText('Tiến độ của bạn vẫn còn nguyên')
})

test.describe('mất mạng', () => {
  test.use({ serviceWorkers: 'allow' })
  test('tải xong một lần thì tắt mạng vẫn đánh được boss', async ({ page, context }) => {
    await page.goto('./')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await context.setOffline(true)
    await page.reload()
    await enterGame(page)
    await openLevel(page, IDS[2])
    await page.locator('.ways').getByRole('button', { name: 'Đánh thật' }).click()
    await page.getByText('Bỏ qua').click()
    await expect(page.locator('.question')).toBeVisible({ timeout: 20_000 })
  })
})

test('sao lưu rồi khôi phục tiến độ', async ({ page }) => {
  await page.goto('./')
  await enterGame(page)
  await page.getByRole('button', { name: 'Thiết lập' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sao lưu tiến độ' }).click()])
  const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8')
  page.on('dialog', (d) => void d.accept())
  const put = (body: string) => page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(body) })
  await put('{"a":1}')
  await expect(page.getByRole('status')).toContainText('không phải bản sao lưu')
  await put(JSON.stringify({ ...JSON.parse(text), version: 1, coins: 777 }))
  await expect(page.getByRole('status')).toContainText('Đã khôi phục')
  await page.getByRole('button', { name: 'Xong', exact: true }).click()
  await expect(page.locator('.purse')).toHaveText('777')
  // Mua sao: sao sau đắt hơn sao trước, tiền trừ đúng.
  await page.locator('.tabs button', { hasText: 'Hạng' }).click()
  await page.locator('.rank-buy .go').click()
  await expect(page.locator('.purse')).toHaveText('772')
  await expect(page.locator('.rank-buy .go')).toContainText('8')
})

test('đề thi thử: làm, nộp, xem điểm, tải lại vẫn còn điểm ở trang Tiến độ', async ({ page }) => {
  await page.goto('/')
  await enterGame(page)
  await toRoom(page, 'exam')
  await page.getByRole('button', { name: 'Bóc đề' }).click()
  await expect(page.locator('.exam-nav button')).toHaveCount(20)
  await page.locator('.choice').first().click()
  await expect(page.locator('.exam-did')).toHaveCount(1)
  // Lỡ bấm Back thì được hỏi lại; lỡ tải lại trang thì đề và câu đã làm vẫn còn.
  await page.goBack()
  await page.getByRole('button', { name: 'Làm tiếp' }).click()
  await page.reload()
  await enterGame(page)
  await toRoom(page, 'exam')
  await expect(page.locator('.exam-did')).toHaveCount(1)
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await expect(page.getByText('Còn 19 câu trống')).toBeVisible()
  await page.getByRole('button', { name: 'Nộp bài', exact: true }).click()
  await expect(page.locator('.exam-score')).toBeVisible()
  await page.waitForTimeout(300)
  await page.reload()
  await enterGame(page)
  await toRoom(page, 'progress')
  await expect(page.getByText('đề thi thử gần nhất')).toBeVisible()
  await expect(page.locator('.prog-list > li')).toHaveCount(worlds.length)
})

test('đề thi thử hết giờ: câu đang mở đã làm đủ thì được nộp theo', async ({ page }) => {
  await page.goto('/')
  await enterGame(page)
  await toRoom(page, 'exam')
  await page.getByRole('button', { name: 'Bóc đề' }).click()
  await expect(page.locator('.exam-nav button')).toHaveCount(20)
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('lgtm-exam')!) as object
    // Trang đang mở có thể ghi đè lúc tải lại, nên sửa ngay trước đó.
    window.addEventListener('pagehide', () => localStorage.setItem('lgtm-exam', JSON.stringify({ ...d, ends: Date.now() + 40_000 })))
  })
  await page.reload()
  await enterGame(page)
  await toRoom(page, 'exam')
  // Không phải đề nào cũng có câu Soi lỗi: có thì chọn một dòng rồi để đó, không thì xếp ống.
  for (let i = 0; i < 20; i++) {
    await page.locator('.exam-nav button').nth(i).click()
    if (await page.locator('.question-spot, .question-order').count()) break
  }
  if (await page.locator('.question-spot').count()) await page.locator('.code .line').first().click()
  else { await page.locator('.pipe').nth(0).click(); await page.locator('.pipe').nth(1).click() }
  await expect(page.locator('.exam-did')).toHaveCount(0)
  await expect(page.locator('.exam-score')).toBeVisible({ timeout: 60_000 })
  expect(await page.locator('.exam-wrong', { hasText: 'Bạn để trống' }).count()).toBe(19)
})

test('các phòng trong tháp đều mở được và quay về được', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await enterGame(page)
  await toRoom(page, 'trip')
  await page.locator('.trip-list button').first().click()
  await expect(page.locator('.trip-next > button')).toHaveCount(3)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Quay lại' }).click()
  await toRoom(page, 'critique')
  await page.getByRole('button', { name: /^Mở đề/ }).click()
  await page.locator('.spec button').first().click()
  await page.getByRole('button', { name: /^Đập búa/ }).click()
  await expect(page.getByRole('button', { name: 'Gọi tên từng chỗ hở' })).toBeVisible()
  // Đang làm dở thì hỏi lại trước khi bỏ.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await page.getByRole('button', { name: 'Thoát' }).click()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.locator('[data-room="climb"]')).toBeDisabled()
  await page.locator('.purse').click()
  await page.locator('.shop-try').nth(1).click()
  await page.locator('.tabs button', { hasText: 'Hạng' }).click()
  await expect(page.locator('.rank-buy .go')).toBeDisabled()
  await page.goBack()
  await expect(page.locator('.town-map li')).toHaveCount(worlds.length)
  expect(errors).toEqual([])
})

test('trang chính hiện ba màn lớn, bản đồ có dãy chấm bấm, kéo và phím mũi tên', async ({ page }) => {
  await page.goto('./')
  await enterGame(page)
  await expect(page.locator('.stop-no')).toHaveText(['1', '2', '3'])
  await expect(page.locator('[data-level]')).toHaveCount(0)
  await page.locator('[data-stop="2"]').click()
  const here = page.locator('.page:not([inert]) .page-no')
  await expect(here).toHaveText('2')
  await expect(page.locator('.page:not([inert]) [data-level]').first()).toHaveAttribute('data-level', '02-01')
  await page.getByRole('button', { name: 'Màn lớn sau' }).click()
  await expect(here).toHaveText('3')
  await page.keyboard.press('ArrowLeft')
  await expect(here).toHaveText('2')
  const track = (await page.locator('.scrub-track').boundingBox())!
  await page.mouse.move(track.x + 40, track.y + 20)
  await page.mouse.down()
  await page.mouse.move(track.x + track.width - 2, track.y + 20, { steps: 8 })
  await page.mouse.up()
  await expect(here).toHaveText('18')
  await expect(page.locator('.page:not([inert]) [data-listen]').first()).toBeVisible()
  await page.goBack()
  await expect(page.locator('.home')).toBeVisible()
  await toMap(page, 0)
  await expect(here).toHaveText('1')
})

test('thị trấn: lăn chuột chạy ngang, kéo chuột không vào nhầm nhà, mũi tên qua khúc', async ({ page }) => {
  await page.goto('./')
  await enterGame(page)
  const town = page.locator('.town-map')
  await town.scrollIntoViewIfNeeded()
  await page.waitForTimeout(700)
  const at = () => town.evaluate((e) => e.scrollLeft)
  const down = () => page.locator('.home').evaluate((e) => e.scrollTop)
  const box = (await town.boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + 60]
  const before = await down()
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, 120)
  await expect.poll(at).toBeGreaterThan(100)
  expect(await down()).toBe(before)
  await page.waitForTimeout(500)
  const mid = await at()
  await page.mouse.down()
  await page.mouse.move(x + 90, y, { steps: 6 })
  await page.mouse.up()
  expect(await at()).toBeLessThan(mid - 60)
  await expect(page.locator('.home')).toBeVisible()
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 200)
  await expect(page.getByRole('button', { name: 'Xem phía phải thị trấn' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xem phía trái thị trấn' }).click()
  await expect(page.getByRole('button', { name: 'Xem phía phải thị trấn' })).toBeVisible()
  await town.locator('button').first().evaluate((b: HTMLElement) => b.click())
  await expect(page.locator('.map')).toBeVisible()
})

test('đổi tên không cần đăng nhập, tải lại vẫn còn', async ({ page }) => {
  await page.goto('./')
  await enterGame(page)
  await page.locator('.me .name-tag').click()
  await page.getByLabel('Tên của bạn').fill('  Cú   Đêm ')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.locator('.me .name-tag')).toHaveText('Cú Đêm')
  await expect.poll(() => savedName(page)).toBe('Cú Đêm')
  await page.reload()
  await enterGame(page)
  await page.locator('.tabs button', { hasText: 'Hạng' }).click()
  await expect(page.locator('.rank-hero .name-tag')).toHaveText('Cú Đêm')
})

test('mất phiên Google thì nút đăng nhập hiện lại, ở màn đăng nhập lẫn trang Nhà', async ({ page }) => {
  // Máy còn dấu đã từng đăng nhập nhưng Google không còn nhận: trước đây nút bị giấu mãi mãi.
  await page.addInitScript(() => { if (!sessionStorage.getItem('da-dat')) { sessionStorage.setItem('da-dat', '1'); localStorage.setItem('lgtm-signed-in', '1') } })
  await page.goto('./')
  await page.locator('.title').click()
  await expect(page.locator('.signin .google')).toBeVisible()
  await page.locator('.signin-skip').click()
  await page.locator('[data-pick="2d"]').click()
  await expect(page.locator('.home .google')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lgtm-signed-in'))).toBeNull()
})
