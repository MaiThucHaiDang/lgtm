import { expect, test, type Page } from '@playwright/test'
import { catalog, worlds } from '../../src/content'
import basics from '../../src/content/basics'
import { lessonLevel } from '../../src/engine/lesson'
import { answer, current } from './bot'

const fresh = '.question:not(:has(+ .verdict))'

/** Ba màn dùng để thử, theo id chứ không theo chỗ đứng trong tháp. */
const IDS = ['09-02', '11-02', '13-05'] as const
const entry = (index: number) => catalog.find((l) => l.id === IDS[index])!

async function enter(page: Page, index: number, way: 'Đánh thật' | 'Học' = 'Đánh thật') {
  await page.goto('./')
  await page.locator('.title').click()
  await page.locator(`[data-level="${IDS[index]}"]`).click()
  await page.locator('.ways').getByRole('button', { name: way }).click()
}

/** Đi tiếp sau lời giải thích. Đúng thì game có thể tự sang câu trước khi kịp bấm; máy chậm thì phải bấm lại. */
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
  await page.getByRole('button', { name: 'Về tháp' }).click()
  await page.reload()
  await page.locator('.title').click()
  await expect(page.locator(`[data-level="${IDS[2]}"]`).locator('.mini-stars')).toHaveAttribute('aria-label', '3 sao')
  await expect(page.locator('.purse')).not.toHaveText('0')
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
  await page.getByRole('button', { name: 'Về tháp' }).click()
  await expect(page.locator(`[data-level="${IDS[2]}"]`)).toContainText('Đã học')
  await expect(page.locator('.world-next h2')).toContainText('Học tiếp ở đây')
})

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
  await page.locator('.title').click()
  await expect(page.locator(`[data-level="${IDS[1]}"]`)).toContainText('Đang học dở')
  await page.locator(`[data-level="${IDS[1]}"]`).click()
  await page.locator('.ways').getByRole('button', { name: 'Học tiếp' }).click()
  await expect(page.locator('.story-title b')).toHaveText(level.school[2]!.title)
})

test('vào nhầm thì thoát được: ở màn ra mắt, giữa truyện, giữa câu học', async ({ page }) => {
  const out = async () => {
    await page.getByRole('button', { name: 'Cài đặt và thoát' }).click()
    await expect(page.getByRole('dialog', { name: 'Tạm dừng' })).toBeVisible()
    await page.getByRole('button', { name: 'Thoát về tháp' }).click()
    await expect(page.locator('[data-level]')).toHaveCount(catalog.length)
  }
  await page.goto('./')
  await page.locator('.title').click()
  await page.locator(`[data-level="${IDS[0]}"]`).click()
  await page.locator('.stagecard h1').waitFor()
  await out()
  await page.locator(`[data-level="${IDS[1]}"]`).click()
  await page.locator('.ways').getByRole('button', { name: 'Học' }).click()
  await page.locator('.story').waitFor()
  await out()
  await page.locator(`[data-level="${IDS[1]}"]`).click()
  await page.locator('.ways').getByRole('button', { name: 'Học' }).click()
  await readStory(page)
  await page.locator(fresh).waitFor()
  await out()
})

test('tải thiếu file thì hiện màn cứu hộ chứ không đen màn hình', async ({ page }) => {
  await page.route(/BattleScreen|Meter-/, (r) => r.abort())
  await page.goto('./')
  await page.locator('.title').click()
  await page.locator(`[data-level="${IDS[2]}"]`).click().catch(() => {})
  // Lần đầu game tự tải lại; bấm vào lần nữa vẫn hỏng thì phải nói rõ.
  await page.locator('.title, .rescue').first().waitFor()
  if (!(await page.locator('.rescue').count())) {
    await page.locator('.title').click()
    await page.locator(`[data-level="${IDS[2]}"]`).click()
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
    await page.locator('.title').click()
    await page.locator(`[data-level="${IDS[2]}"]`).click()
    await page.locator('.ways').getByRole('button', { name: 'Đánh thật' }).click()
    await page.getByText('Bỏ qua').click()
    await expect(page.locator('.question')).toBeVisible({ timeout: 20_000 })
  })
})

test('sao lưu rồi khôi phục tiến độ', async ({ page }) => {
  await page.goto('./')
  await page.locator('.title').click()
  await page.getByRole('button', { name: 'Thiết lập' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sao lưu tiến độ' }).click()])
  const text = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8')
  page.on('dialog', (d) => void d.accept())
  const put = (body: string) => page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(body) })
  await put('{"a":1}')
  await expect(page.getByRole('status')).toContainText('không phải bản sao lưu')
  await put(JSON.stringify({ ...JSON.parse(text), coins: 777 }))
  await expect(page.getByRole('status')).toContainText('Đã khôi phục')
  await page.getByRole('button', { name: 'Xong', exact: true }).click()
  await expect(page.locator('.purse')).toHaveText('777')
})

test('đề thi thử: làm, nộp, xem điểm, tải lại vẫn còn điểm ở trang Tiến độ', async ({ page }) => {
  await page.goto('/')
  await page.locator('.title').click()
  await page.getByRole('button', { name: 'Đề thi thử' }).click()
  await page.getByRole('button', { name: 'Bóc đề' }).click()
  await expect(page.locator('.exam-nav button')).toHaveCount(20)
  await page.locator('.choice').first().click()
  await expect(page.locator('.exam-did')).toHaveCount(1)
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page.getByText('Còn 19 câu trống')).toBeVisible()
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page.locator('.exam-score')).toBeVisible()
  await page.waitForTimeout(300)
  await page.reload()
  await page.locator('.title').click()
  await page.getByRole('button', { name: /^Tiến độ/ }).click()
  await expect(page.getByText('đề thi thử gần nhất')).toBeVisible()
  await expect(page.locator('.prog-list > li')).toHaveCount(worlds.length)
})

test('các phòng trong tháp đều mở được và quay về được', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await page.locator('.title').click()
  await page.getByRole('button', { name: 'Đường Thư' }).click()
  await page.locator('.trip-list button').first().click()
  await expect(page.locator('.trip-next > button')).toHaveCount(3)
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Quay lại' }).click()
  await page.getByRole('button', { name: 'Phòng Phản Biện' }).click()
  await page.getByRole('button', { name: /^Mở đề/ }).click()
  await page.locator('.spec button').first().click()
  await page.getByRole('button', { name: /^Đập búa/ }).click()
  await expect(page.getByRole('button', { name: 'Gọi tên từng chỗ hở' })).toBeVisible()
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Quay lại' }).click()
  await page.locator('.purse-btn').click()
  await page.locator('.shop-try').nth(1).click()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.locator('.town-map li')).toHaveCount(worlds.length)
  await expect(page.getByRole('button', { name: 'Leo Tháp Đêm' })).toBeDisabled()
  expect(errors).toEqual([])
})
