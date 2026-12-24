import type { PipeItem, PipeRequest } from '../content/schema'

export type StepKind = 'pass' | 'skip' | 'answer' | 'throw'

export interface PipeStep {
  itemId: string
  kind: StepKind
  note: string
}

export interface PipeRun {
  request: PipeRequest
  steps: PipeStep[]
  status: number
  /** false: Express tự trả trang HTML của nó, trong môi trường dev có cả stack trace. */
  json: boolean
  ok: boolean
}

const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)

/** Cho một request chạy qua các mắt xích theo đúng luật của Express 5. Test so nó với Express thật. */
export function runPipeline(items: readonly PipeItem[], request: PipeRequest): PipeRun {
  const steps: PipeStep[] = []
  let parsed = false
  let error: number | null = null
  const body = request.body ?? 'none'

  const answer = (status: number, json: boolean): PipeRun => ({
    request,
    steps,
    status,
    json,
    ok: json && status === request.expect,
  })

  for (const { id, acts } of items) {
    const push = (kind: StepKind, note: string) => steps.push({ itemId: id, kind, note })

    if (error !== null) {
      if (acts.type === 'error') {
        push('answer', `bắt được lỗi, trả ${error}`)
        return answer(error, true)
      }
      push('skip', 'đang có lỗi, bị bỏ qua')
      continue
    }

    switch (acts.type) {
      case 'log':
        push('pass', 'ghi log rồi next()')
        break
      case 'json':
        if (body === 'broken') {
          error = 400
          push('throw', 'body hỏng, ném lỗi 400')
        } else {
          parsed ||= body === 'ok'
          push('pass', body === 'ok' ? 'đọc body thành object' : 'không có body, next()')
        }
        break
      case 'guard':
        if (!under(request.path, acts.path)) push('pass', 'không phải đường này')
        else if (request.token) push('pass', 'có token, next()')
        else {
          push('answer', 'không token, trả 401')
          return answer(401, true)
        }
        break
      case 'route':
        if (acts.method !== request.method || acts.path !== request.path) push('pass', 'không khớp')
        else if (acts.needsBody && !parsed) {
          error = 500
          push('throw', 'req.body là undefined')
        } else if (request.crash) {
          error = 500
          push('throw', 'handler ném lỗi')
        } else {
          push('answer', `trả ${acts.status}`)
          return answer(acts.status, true)
        }
        break
      case 'notFound':
        push('answer', 'trả 404 cho mọi thứ')
        return answer(404, true)
      case 'error':
        push('pass', 'chưa có lỗi nào, bị bỏ qua')
        break
    }
  }
  return answer(error ?? 404, false)
}

/** Request đầu tiên hỏng, hoặc request cuối nếu tất cả đều ổn: thứ đáng cho người chơi xem. */
export function mostTellingRun(items: readonly PipeItem[], requests: readonly PipeRequest[]): PipeRun {
  const runs = requests.map((r) => runPipeline(items, r))
  return runs.find((r) => !r.ok) ?? runs.at(-1)!
}
