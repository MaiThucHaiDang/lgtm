import { PGlite } from '@electric-sql/pglite'
import express, { type ErrorRequestHandler, type Express, type RequestHandler } from 'express'
import type { AddressInfo } from 'node:net'
import { catalog } from '../../src/content'
import basics from '../../src/content/basics'
import type { Question, QuestionKind, QuestionOf } from '../../src/content/schema'

const levels = await Promise.all(catalog.map((c) => c.load()))
export const allLevels = levels
export const allQuestions: Question[] = [...basics.questions, ...levels.flatMap((l) => [...l.minions, ...l.phases.flatMap((p) => p.pool), ...l.school.flatMap((c) => c.questions)])]

export function question<K extends QuestionKind>(id: string, kind: K): QuestionOf<K> {
  const q = allQuestions.find((x) => x.id === id)
  if (!q || q.kind !== kind) throw new Error(`không có câu ${kind} ${id}`)
  return q as QuestionOf<K>
}

export interface Reply {
  status: number
  type: string
  text: string
}

/** Mở server thật ở một cổng trống, gửi các request, rồi đóng. */
export async function withServer<T>(app: Express, run: (send: (path: string, init?: RequestInit) => Promise<Reply>) => Promise<T>): Promise<T> {
  const server = app.listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const { port } = server.address() as AddressInfo
  try {
    return await run(async (path, init) => {
      const res = await fetch(`http://127.0.0.1:${port}${path}`, init)
      return { status: res.status, type: res.headers.get('content-type') ?? '', text: await res.text() }
    })
  } finally {
    server.closeAllConnections()
    await new Promise((r) => server.close(r))
  }
}

export const isJson = (r: Reply) => r.type.startsWith('application/json')
export const isHtml = (r: Reply) => r.type.startsWith('text/html')

/** Chạy nguyên văn đoạn code trong đề, với các biến mà đề coi là đã có sẵn. */
export async function runCode(code: string[], scope: Record<string, unknown>, returns = 'undefined'): Promise<unknown> {
  const AsyncFunction = (async () => {}).constructor as new (...args: string[]) => (...args: unknown[]) => Promise<unknown>
  return new AsyncFunction(...Object.keys(scope), `${code.join('\n')}\nreturn ${returns}`)(...Object.values(scope))
}

export const notFound: RequestHandler = (_req, res) => void res.status(404).json({ error: { code: 'NOT_FOUND' } })
export const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  res.status(err.status ?? 500).json({ error: { code: 'SERVER_ERROR' } })
}
export const quietExpress = () => {
  const app = express()
  // Error handler mặc định của Express in lỗi ra console trừ khi env là test.
  app.set('env', 'test')
  return app
}

/** PostgreSQL thật (PGlite) mang giao diện pool.query của `pg`. */
export async function database(setup: string) {
  const db = await PGlite.create()
  await db.exec(setup)
  return {
    db,
    pool: { query: (sql: string, params?: unknown[]) => db.query<Record<string, unknown>>(sql, params) },
  }
}
