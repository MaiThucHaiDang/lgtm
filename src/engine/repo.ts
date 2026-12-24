import type { Concept } from '../content/schema'
import type { Card } from './srs'
import type { Rng } from './rng'
import type { VivaCard } from './viva'

/** Dòng code thật trông thế này thì thầy hay hỏi khái niệm kia. Mẫu nào cụ thể hơn đứng trước. */
const RULES: readonly (readonly [RegExp, string])[] = [
  [/jwt\.verify\(.*algorithms/, 'auth.jwt-algorithms'],
  [/jwt\.verify\(/, 'auth.jwt-verify'],
  [/jwt\.sign\(.*expiresIn|expiresIn\s*:/, 'auth.token-short-life'],
  [/jwt\.sign\(/, 'auth.token-claims'],
  [/timingSafeEqual\(/, 'auth.safe-compare'],
  [/\b(scrypt|scryptSync|bcrypt\.hash|argon2\.hash)\(/, 'auth.password-hash'],
  [/createHmac\(/, 'pay.signature'],
  [/randomBytes\(|randomUUID\(/, 'node.random-secret'],
  [/requireRole\(|req\.user\.role\b|allowRoles?\(/, 'auth.roles'],
  [/(app|router)\.(get|post|put|patch|delete)\(.*(requireAuth|authenticate|isAuth)/i, 'express.guard-on-route'],
  [/AND\s+\w*(customer|owner|user)_?id\s*=\s*\$\d/i, 'auth.ownership'],
  [/=\s*req\.user\.(id|sub)\b/, 'auth.owner-from-token'],
  [/express\.json\(/, 'express.body-first'],
  [/app\.use\(\s*\(\s*err\s*,|function \w*\(\s*err\s*,\s*req/, 'express.one-error-shape'],
  [/\bcors\(/, 'cors.allow-list'],
  [/\bnext\(\s*(err|error|e)\s*\)|\bnext\(\)/, 'express.answer-or-next'],
  [/return\s+res\.(status|json|sendStatus)|return\s+void\s+res/, 'express.return-after-answer'],
  [/ON CONFLICT/i, 'pay.idempotent'],
  [/\.release\(\)/, 'pool.release'],
  [/['"`]\s*(BEGIN|COMMIT|ROLLBACK)\b/i, 'pool.transaction'],
  [/new (pg\.)?Pool\(/, 'pool.lend'],
  [/\bUNIQUE\b/, 'sql.constraints'],
  [/\bREFERENCES\b|PRIMARY KEY/i, 'sql.keys'],
  [/\bLIMIT\b.*\$\d|\bOFFSET\b/i, 'sql.paging'],
  [/\bI?LIKE\b/i, 'sql.like-escape'],
  [/ORDER BY/i, 'sql.order-by'],
  [/\b(LEFT |INNER )?JOIN\b/i, 'sql.join'],
  [/timestamptz/i, 'time.moment'],
  [/=\s*\$\d|VALUES\s*\(\s*\$1/i, 'sql.placeholder'],
  [/process\.env\.\w+\s*(\|\||\?\?)/, 'secret.no-fallback'],
  [/process\.env\./, 'secret.one-door'],
  [/createSignedUrl|getSignedUrl/, 'upload.signed-url'],
  [/fileSize\s*:/, 'upload.size-limit'],
  [/originalname|mimetype/, 'upload.claims'],
  [/0x89|0xff,?\s*0xd8|magic|\.subarray\(0/i, 'upload.magic-bytes'],
  [/status\(409\)|sendStatus\(409\)/, 'crud.conflict-409'],
  [/status\(40[13]\)|sendStatus\(40[13]\)/, 'auth.401-403-404'],
  [/status\(404\)|sendStatus\(404\)/, 'express.last-two'],
  [/status\(20[14]\)|sendStatus\(204\)/, 'rest.success-code'],
  [/!\s*(res|r|response)\.ok\b/, 'fetch.res-ok'],
  [/AbortController|signal\s*:|\.abort\(\)/, 'react.cancel-not-fail'],
  [/clearInterval\(|clearTimeout\(|return \(\) =>/, 'react.effect-cleanup'],
  [/\}\s*,\s*\[[^\]]*\]\s*\)/, 'react.deps-list'],
  [/createContext\(|useContext\(/, 'react.provider-owns'],
  [/\bkey=\{/, 'react.key-identity'],
  [/dangerouslySetInnerHTML|\.innerHTML\s*=/, 'xss.text-only'],
  [/preventDefault\(\)/, 'form.prevent-default'],
  [/disabled=\{.*(ing|busy|pending|loading)/i, 'form.lock-while-sending'],
  [/<Navigate\b.*replace|navigate\(.*replace/, 'route.replace'],
  [/<Navigate\b|RequireAuth|ProtectedRoute/, 'route.guard-next'],
  [/useParams\(/, 'route.use-params'],
  [/useSearchParams\(/, 'url.four-places'],
  [/localStorage\.|sessionStorage\./, 'session.lifetime'],
  [/Promise\.all\(/, 'js.await-together'],
  [/useState\(/, 'react.props-state'],
  [/assert\.(equal|strictEqual|deepEqual)\(.*40[1349]|toBe\(40[1349]\)/, 'test.refusal-with-success'],
  [/Math\.(round|floor)\(.*(0\.\d|\* *\d+ *\/ *100)/, 'pay.deposit-integer'],
]
export const repoConcepts = [...new Set(RULES.map(([, id]) => id))]

const ASKS = [
  'Thầy chỉ vào dòng này trong repo của em. Nó làm gì? Bỏ đi thì sao? Test nào đỏ?',
  'Dòng này do em viết hay trợ lý viết? Giải thích cho thầy vì sao cần nó.',
  'Nếu xoá dòng này rồi chạy lại app, điều gì hỏng đầu tiên? Làm sao em biết?',
]
const AROUND = 5

export interface SourceFile { name: string; text: string }

/** Không bao giờ mở file bí mật, thư viện, file đã build. */
export const isReadable = (path: string) => /\.(m?jsx?|tsx?|sql)$/i.test(path) && !/(^|\/)(node_modules|dist|build|coverage|\.git|\.vite)\//.test(path) && !/(^|\/)\.env|\.min\.js$/i.test(path)

/** Bốc câu hỏi từ code thật. Mỗi khái niệm tối đa hai dòng, để thầy không hỏi mãi một chuyện. */
export function repoCards(files: readonly SourceFile[], conceptById: ReadonlyMap<string, Concept>, levelOf: ReadonlyMap<string, string>, rng: Rng): VivaCard[] {
  const found: { rule: string; file: SourceFile; line: number; lines: string[] }[] = []
  for (const file of files) {
    const lines = file.text.split(/\r?\n/)
    lines.forEach((text, line) => {
      if (text.length > 300 || /^\s*(\/\/|\*|\/\*|--|import\b)/.test(text)) return
      const rule = RULES.find(([re]) => re.test(text))?.[1]
      if (rule) found.push({ rule, file, line, lines })
    })
  }
  const taken = new Map<string, number>()
  return rng.shuffle(found).flatMap(({ rule, file, line, lines }) => {
    const c = conceptById.get(rule)
    const n = taken.get(rule) ?? 0
    if (!c || n >= 2) return []
    taken.set(rule, n + 1)
    const from = Math.max(0, line - AROUND)
    const code = dedent(lines.slice(from, line + AROUND + 1))
    return [{ id: `repo:${file.name}:${line + 1}`, concept: rule, ask: rng.pick(ASKS), code, point: line - from + 1, what: c.what, why: c.why, test: c.test, follow: c.smell, level: levelOf.get(rule) ?? '', where: `${file.name}, dòng ${line + 1}`, first: from + 1 }]
  })
}

function dedent(lines: string[]): string[] {
  const pads = lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length)
  const cut = pads.length ? Math.min(...pads) : 0
  return lines.map((l) => l.slice(cut))
}

/** Bao nhiêu khái niệm trong code này bạn đã học, để biết còn hổng chỗ nào trước khi vào phòng thi. */
export const coverage = (cards: readonly VivaCard[], known: Readonly<Record<string, Card>>) => {
  const ids = [...new Set(cards.map((c) => c.concept))]
  return { total: ids.length, known: ids.filter((id) => (known[id]?.box ?? 0) >= 2).length }
}
