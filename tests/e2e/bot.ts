import type { Page } from '@playwright/test'
import type { Level, Question } from '../../src/content/schema'

const all = (level: Level): Question[] => [...level.minions, ...level.phases.flatMap((p) => p.pool)]

/** Câu đang hiện trên màn hình, tìm theo đề (và code, vì vài câu trùng đề). */
export async function current(page: Page, level: Level): Promise<Question> {
  const prompt = await page.locator('.prompt').textContent()
  const same = all(level).filter((q) => q.prompt === prompt)
  if (same.length === 1) return same[0]!
  const body = (await page.locator('.question').innerText()).replace(/\s+/g, '')
  const fits = same.find((q) => {
    if (q.kind === 'parry' || q.kind === 'trace') return q.options.every((o) => body.includes(o.replace(/\s+/g, ''))) && (q.code ?? []).every((l) => body.includes(l.replace(/\s+/g, '')))
    if (q.kind === 'spot') return q.code.every((l) => body.includes(l.replace(/\s+/g, '')))
    if (q.kind === 'forge') return q.tokens.every((t) => body.includes(t.replace(/\s+/g, '')))
    if (q.kind === 'order') return q.items.every((i) => body.includes(i.code.replace(/\s+/g, '')))
    return body.includes(q.line.replace(/\s+/g, '').slice(0, 20))
  })
  if (!fits) throw new Error(`Không nhận ra câu: ${prompt}`)
  return fits
}

/** Nút có đúng chữ này. Bỏ số thứ tự in ở đầu nút ra trước khi so, kẻo «1» và «75000» thành «175000». */
async function exact(page: Page, scope: string, text: string) {
  const all = page.locator(scope)
  await all.first().waitFor()
  const at = await all.evaluateAll((els, want) => els.findIndex((el) => {
    const copy = el.cloneNode(true) as HTMLElement
    copy.querySelector('kbd, i, small')?.remove()
    return copy.textContent === want
  }), text)
  if (at < 0) throw new Error(`Không thấy nút «${text}»`)
  return all.nth(at)
}

/** Trả lời như người chơi: bấm thật vào nút trên màn hình. `press` là false thì làm đủ bài nhưng để đó, không bấm nút nộp. */
export async function answer(page: Page, q: Question, correct = true, press = true) {
  const go = async () => { if (press) await page.locator('.question .go').click() }
  // Máy bấm nhanh hơn người: câu vừa hiện mà chạm ngay chỗ cũ trong 350 ms thì game coi là chạm đúp và bỏ qua.
  await page.waitForTimeout(380)
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return (await exact(page, '.choice', correct ? q.answer : q.options.find((o) => o !== q.answer)!)).click()
    case 'spot': {
      const line = correct ? q.answerLines[0]! : Number(Object.keys(q.whyWrong)[0])
      await page.locator('.code .line').nth(line - 1).click()
      return go()
    }
    case 'forge': {
      const pick = correct ? q.accepts[0]! : q.tokens.toReversed().slice(0, q.accepts[0]!.length)
      for (const t of pick) await (await exact(page, '.tokens .token', t)).click()
      return go()
    }
    case 'order': {
      if (correct) {
        for (const [i, id] of q.validOrders[0]!.entries()) {
          const code = q.items.find((x) => x.id === id)!.code
          const codes = await page.locator('.pipe code').allTextContents()
          const at = codes.indexOf(code)
          if (at === i) continue
          await page.locator('.pipe').nth(at).click()
          await page.locator('.pipe').nth(i).click()
        }
      }
      return go()
    }
    case 'oral':
      for (const part of ['what', 'why', 'test'] as const) await (await exact(page, '.choice', correct ? q.parts[part].ok : q.parts[part].no[0]!)).click()
  }
}
