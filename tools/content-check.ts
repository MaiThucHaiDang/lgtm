import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { catalog, worlds } from '../src/content'
import { conceptById, concepts } from '../src/content/concepts'
import basics from '../src/content/basics'
import { glossary, termsIn } from '../src/content/glossary'
import { chapterSchema, conceptSchema, levelSchema, worldSchema, type Chapter, type Level, type Question } from '../src/content/schema'
import { runPipeline } from '../src/engine/pipeline'
import { words } from '../src/engine/reading'

const errors: string[] = []
const warnings: string[] = []
/** Đáng xem lại nhưng không làm trượt. */
const nags: string[] = []
const fail = (where: string, what: string) => errors.push(`${where}: ${what}`)

// Mục § có thật trong slide không. Chỉ kiểm được trên máy có reference/, CI thì bỏ qua.
const sections = new Map<string, Set<string>>()
if (existsSync('reference/slides')) {
  for (const f of readdirSync('reference/slides')) {
    const found = readFileSync(`reference/slides/${f}`, 'utf8').matchAll(/^===== slide \d+ · §(\w+)/gm)
    sections.set(f.slice(0, 3), new Set([...found].map((m) => m[1]!)))
  }
}
const seenSources = new Map<string, { concepts: Set<string>; questions: number }>()
function checkSource(where: string, source: string[], concept: string | null) {
  for (const s of source) {
    const m = s.match(/^(?:(S\d\d) )?(?:§(\w+)|slide \d+)$/)
    if (!m) fail(where, `nguồn viết sai dạng: ${s}`)
    else if (m[1] && m[2] && sections.size > 0 && !sections.get(m[1])?.has(m[2])) fail(where, `slide không có mục ${s}`)
    const key = m?.[1] ?? s
    const row = seenSources.get(key) ?? { concepts: new Set(), questions: 0 }
    if (concept) row.concepts.add(concept)
    else row.questions++
    seenSources.set(key, row)
  }
}

for (const w of worlds) {
  const r = worldSchema.safeParse(w)
  if (!r.success) for (const i of r.error.issues) fail(`thế giới ${w.id}`, `${i.path.join('.')}: ${i.message}`)
}

const levelIds = new Set(catalog.map((l) => l.id))
for (const c of concepts) {
  const r = conceptSchema.safeParse(c)
  if (!r.success) for (const i of r.error.issues) fail(c.id, `${i.path.join('.')}: ${i.message}`)
  for (const n of c.needs) if (!conceptById.has(n)) fail(c.id, `needs trỏ tới khái niệm lạ: ${n}`)
  if (!levelIds.has(c.taughtIn)) warnings.push(`${c.id}: sẽ được dạy ở màn ${c.taughtIn}, chưa xây`)
  checkSource(c.id, c.source, c.id)
}
if (conceptById.size !== concepts.length) fail('concepts', 'có id trùng')

const ids = new Set<string>()

/** Các phương án sai phải có whyWrong. */
function wrongAnswers(q: Question): string[] {
  switch (q.kind) {
    case 'parry':
    case 'trace':
      return q.options.filter((o) => o !== q.answer)
    case 'spot':
      // Dòng chỉ có dấu đóng ngoặc thì không bấm được, nên không cần giải thích.
      return q.code.flatMap((line, i) => (/[\p{L}\d]/u.test(line) && !q.answerLines.includes(i + 1) ? [String(i + 1)] : []))
    case 'forge':
      return q.tokens
    case 'oral':
      return Object.values(q.parts).flatMap((p) => p.no)
    case 'order':
      return []
  }
}

function permutations<T>(xs: T[]): T[][] {
  return xs.length <= 1 ? [xs] : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]))
}

/** Đúng luôn là phương án dài nhất thì người chơi học mẹo thay vì học bài. */
function longestIsRight(q: Question): boolean[] {
  const longest = (ok: string, no: string[]) => no.every((n) => n.length < ok.length)
  if (q.kind === 'parry' || q.kind === 'trace') {
    if (q.options.every((o) => o.length <= 3)) return []
    return [longest(q.answer, q.options.filter((o) => o !== q.answer))]
  }
  return q.kind === 'oral' ? Object.values(q.parts).map((p) => longest(p.ok, p.no)) : []
}

function checkQuestion(q: Question) {
  if (ids.has(q.id)) fail(q.id, 'id trùng')
  ids.add(q.id)
  for (const n of q.needs) if (!conceptById.has(n)) fail(q.id, `needs trỏ tới khái niệm lạ: ${n}`)
  checkSource(q.id, q.source, null)

  const wrong = wrongAnswers(q)
  for (const w of wrong) if (!q.whyWrong[w]) fail(q.id, `thiếu whyWrong cho «${w}»`)
  for (const k of Object.keys(q.whyWrong)) if (!wrong.includes(k)) fail(q.id, `whyWrong thừa «${k}»`)

  if ((q.kind === 'parry' || q.kind === 'trace') && !q.options.includes(q.answer)) fail(q.id, 'answer không nằm trong options')
  if (q.kind === 'spot' && Math.max(...q.answerLines) > q.code.length) fail(q.id, 'answerLines vượt quá số dòng')
  if (q.kind === 'forge') {
    const slots = q.template.join('\n').split('▢').length - 1
    for (const ok of q.accepts) {
      if (ok.length !== slots) fail(q.id, `có ${slots} chỗ trống mà đáp án có ${ok.length} mảnh`)
      for (const t of ok) if (!q.tokens.includes(t)) fail(q.id, `đáp án dùng mảnh không có: ${t}`)
    }
  }
  if (q.kind === 'order') {
    // Đáp án của câu order không ai được đoán: phải trùng khít với những gì mô phỏng nói.
    const actual = permutations(q.items)
      .filter((p) => q.simulate.every((r) => runPipeline(p, r).ok))
      .map((p) => p.map((i) => i.id).join(','))
      .sort()
    const declared = q.validOrders.map((o) => o.join(',')).sort()
    if (actual.join(' | ') !== declared.join(' | ')) {
      fail(q.id, `validOrders khai báo sai. Mô phỏng ra:\n      ${actual.map((a) => JSON.stringify(a.split(','))).join(',\n      ')}`)
    }
  }
}

/** Phần học viết cho người chưa biết gì: câu ngắn, và từ khó nào cũng phải tra được. */
const LONGEST = 22
function checkChapter(where: string, c: Chapter) {
  const texts = [...c.scenes.map((s) => s.text), ...c.questions.flatMap((q) => [q.prompt, q.hint, q.explain, ...Object.values(q.whyWrong)])]
  for (const t of texts) for (const s of t.split(/[.?!:…]+/)) if (words(s) > LONGEST) fail(`${where} «${c.title}»`, `câu dài ${words(s)} từ: ${s.trim()}`)
  c.questions.forEach(checkQuestion)
  if (c.ask !== undefined && c.ask >= c.questions.length) fail(`${where} «${c.title}»`, 'ask phải nhỏ hơn số câu thì mới bốc ngẫu nhiên được')
  if (!c.bridge) {
    for (const q of c.questions) if (q.difficulty !== 1) fail(q.id, 'câu trong phần học phải là độ khó 1')
    return
  }
  // Chương nối: trang nào cũng có code thật, và phải bốc ngẫu nhiên như trận đánh.
  if (c.ask === undefined) fail(`${where} «${c.title}»`, 'chương nối phải có ask')
  if (!c.scenes.some((s) => s.code)) fail(`${where} «${c.title}»`, 'chương nối phải đọc code thật')
  for (const q of c.questions) if (q.difficulty === 3) fail(q.id, 'câu trong chương nối tối đa độ khó 2')
}
{
  const r = chapterSchema.safeParse(basics)
  if (!r.success) for (const i of r.error.issues) fail('chương vỡ lòng', `${i.path.map(String).join('.')}: ${i.message}`)
  checkChapter('chương vỡ lòng', basics)
}
const known = new Set<string>()
for (const t of glossary) {
  if (words(t.says) > 40) fail(`từ «${t.word}»`, 'giải thích quá 40 từ')
  for (const m of t.match) {
    if (known.has(m)) fail(`từ «${t.word}»`, `cách viết «${m}» đã thuộc từ khác`)
    known.add(m)
    if (termsIn(` ${m} `)[0] !== t) fail(`từ «${t.word}»`, `không tự tìm thấy «${m}»`)
  }
}

const levels: Level[] = []
for (const entry of catalog) {
  const level = await entry.load()
  levels.push(level)
  const at = `màn ${level.id}`
  const r = levelSchema.safeParse(level)
  if (!r.success) {
    for (const i of r.error.issues) {
      let node: unknown = level
      let where = at
      for (const p of i.path) {
        node = (node as Record<PropertyKey, unknown>)?.[p as string]
        if (node && typeof node === 'object' && 'id' in node && typeof node.id === 'string') where = node.id
      }
      fail(where, `${i.path.map(String).join('.')}: ${i.message}`)
    }
  }
  if (level.id !== entry.id || level.title !== entry.title || level.boss.rig !== entry.rig) fail(at, 'không khớp với catalog')
  const questions = [...level.minions, ...level.phases.flatMap((p) => p.pool)]
  for (const p of level.phases) if (p.pool.length < p.hp + 3) fail(`${at} «${p.title}»`, `có ${p.pool.length} câu cho ${p.hp} máu, cần dư ít nhất 3`)
  // Vào trận không được gặp kiểu câu chưa từng thử ở phần học.
  const bridges = level.school.filter((c) => c.bridge)
  if (!bridges.length || level.school.slice(-bridges.length).some((c) => !c.bridge)) fail(at, 'phần học phải kết thúc bằng chương nối với code thật')
  const practised = new Set(bridges.flatMap((c) => c.questions.map((q) => q.kind)))
  for (const k of new Set(questions.map((q) => q.kind))) if (!practised.has(k)) fail(at, `chương nối chưa cho tập kiểu câu ${k}`)
  questions.forEach(checkQuestion)
  for (const q of questions) if (!q.plain) fail(q.id, 'thiếu plain: lời kể lại dễ hiểu')
  for (const c of level.school) checkChapter(at, c)
  const lessons = level.school.flatMap((c) => c.questions)
  for (const t of level.teaches) {
    if (conceptById.get(t)?.taughtIn !== level.id) fail(at, `teaches ${t} nhưng khái niệm này ghi là dạy ở nơi khác`)
    if (!questions.some((q) => q.needs.includes(t))) fail(at, `dạy ${t} mà không câu nào dùng`)
    if (!lessons.some((q) => q.needs.includes(t))) fail(at, `phần học bỏ quên ${t}`)
  }
  const flags = questions.flatMap(longestIsRight)
  const share = flags.filter(Boolean).length / Math.max(flags.length, 1)
  if (share > 0.5) fail(at, `đáp án đúng là phương án dài nhất trong ${Math.round(share * 100)}% số câu`)
  const lessonFlags = lessons.flatMap(longestIsRight)
  const lessonShare = lessonFlags.filter(Boolean).length / Math.max(lessonFlags.length, 1)
  if (lessonShare > 0.5) nags.push(`${at}: phần học có ${Math.round(lessonShare * 100)}% số câu mà đáp án đúng dài nhất, người học chỉ cần chọn câu dài`)
  const kinds = new Map<string, number>()
  for (const q of questions) kinds.set(q.kind, (kinds.get(q.kind) ?? 0) + 1)
  console.log(
    `${level.id}  ${level.title.padEnd(16)} ${questions.length} câu + ${lessons.length} câu học  ` +
      `${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}  · đúng = dài nhất: ${Math.round(share * 100)}%`,
  )
}

console.log('\nBảng phủ (nguồn → khái niệm, câu)')
for (const [k, v] of [...seenSources].sort(([a], [b]) => a.localeCompare(b, 'vi', { numeric: true }))) {
  console.log(`  ${k.padEnd(5)} ${String(v.concepts.size).padStart(3)} khái niệm  ${String(v.questions).padStart(3)} câu`)
}
if (warnings.length) console.log(`\nChưa xây tới:\n  ${warnings.join('\n  ')}`)
if (nags.length) console.warn(`\n⚠ ${nags.length} chỗ nên xem lại\n  ${nags.join('\n  ')}`)
if (errors.length) {
  console.error(`\n✖ ${errors.length} lỗi\n  ${errors.join('\n  ')}`)
  process.exit(1)
}
console.log('\n✔ Nội dung ổn')
