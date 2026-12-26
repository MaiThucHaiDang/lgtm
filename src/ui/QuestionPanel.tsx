import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { play } from '../audio'
import type { PipeItem, PipeRequest, Question, QuestionOf } from '../content/schema'
import type { Resolution } from '../engine/battle'
import { forgeMiss, type Answer } from '../engine/judges'
import type { Presented } from '../engine/picker'
import { mostTellingRun, type PipeRun } from '../engine/pipeline'
import { Code, highlight, type LineMark } from './Code'
import { Scene } from './Scene'
import { Say } from './Words'

export const KIND_NAMES = {
  parry: 'Đỡ đòn', spot: 'Soi lỗi', forge: 'Rèn code', order: 'Xếp ống', trace: 'Đoán kết quả', oral: 'Đấu khẩu',
} as const

/** Câu dài thì đấu trường nhường bớt chỗ trên điện thoại. */
export const isTall = (q: Question | undefined) => !!q && ((q.kind === 'order' && q.items.length > 3) || (q.kind === 'spot' && q.code.length > 7))

interface PanelProps {
  shown: Presented
  resolution: Resolution | null
  onAnswer: (a: Answer) => void
  /** Bài đã làm đủ mà chưa bấm nút, để hết giờ thì nộp luôn; null là chưa đủ. */
  onDraft?: (a: Answer | null) => void
  onPreview?: (items: PipeItem[] | null) => void
  /** Đám bạn nhỏ lấp khoảng trống của bảng. */
  friends?: ReactNode
}

/** Báo bản nháp mỗi khi người chơi đổi bài làm; null là chưa làm đủ. */
function useDraft(draft: Answer | null, onDraft: PanelProps['onDraft']) {
  const latest = useRef(onDraft)
  useEffect(() => {
    latest.current = onDraft
  })
  const key = draft && JSON.stringify(draft)
  useEffect(() => {
    latest.current?.(key ? (JSON.parse(key) as Answer) : null)
  }, [key])
}

/** Phím số 1–9 bấm vào lựa chọn tương ứng, cho người chơi trên máy tính. */
function useDigits(count: number, enabled: boolean, pick: (i: number) => void) {
  const latest = useRef(pick)
  useEffect(() => {
    latest.current = pick
  })
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1
      if (i >= 0 && i < count && !e.ctrlKey && !e.metaKey && !e.altKey) latest.current(i)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, enabled])
}

function Choices({ options, resolution, onPick }: { options: string[]; resolution: Resolution | null; onPick: (o: string) => void }) {
  useDigits(options.length, !resolution, (i) => onPick(options[i]!))
  const short = options.every((o) => o.length <= 12)
  if (resolution) return null
  return (
    <div className={`choices ${short ? 'choices-grid' : ''}`}>
      {options.map((o, i) => (
        <button key={o} type="button" className={`choice ${short ? 'choice-short' : ''}`} onClick={() => onPick(o)}>
          <kbd>{i + 1}</kbd>
          <span>{o}</span>
        </button>
      ))}
    </div>
  )
}

function Pick({ shown, resolution, onAnswer }: PanelProps) {
  const q = shown.q as QuestionOf<'parry'> | QuestionOf<'trace'>
  return (
    <>
      {q.code && <Code lines={q.code} />}
      <Choices options={shown.options} resolution={resolution} onPick={(choice) => onAnswer({ kind: q.kind, choice })} />
    </>
  )
}

/** Trả lời xong thì chỉ giữ các dòng quanh chỗ cần nhìn, nhường chỗ cho lời giải thích. */
const near = (lines: number[]) => (n: number) => lines.some((l) => Math.abs(l - n) <= 1)

function Spot({ shown, resolution, onAnswer, onDraft }: PanelProps) {
  const q = shown.q as QuestionOf<'spot'>
  const [line, setLine] = useState<number | null>(null)
  useDraft(line === null ? null : { kind: 'spot', line }, onDraft)
  const marks: Record<number, LineMark> = {}
  if (resolution) {
    if (resolution.answer?.kind === 'spot') marks[resolution.answer.line] = 'wrong'
    for (const n of q.answerLines) marks[n] = 'right'
  } else if (line) marks[line] = 'picked'
  return (
    <>
      <Code lines={q.code} marks={marks} only={resolution ? near(Object.keys(marks).map(Number)) : undefined} onPick={resolution ? undefined : (n) => { play('tap'); setLine(n) }} />
      {!resolution && (
        <button type="button" className="go" disabled={line === null} onClick={() => onAnswer({ kind: 'spot', line: line! })}>
          {line === null ? 'Chạm vào dòng đáng ngờ' : `Chém dòng ${line}`}
        </button>
      )}
    </>
  )
}

function Forge({ shown, resolution, onAnswer, onDraft }: PanelProps) {
  const q = shown.q as QuestionOf<'forge'>
  const count = q.accepts[0]!.length
  const [filled, setFilled] = useState<(string | null)[]>(() => Array.from({ length: count }, () => null))
  const ready = filled.every((f) => f !== null)
  useDraft(ready ? { kind: 'forge', tokens: filled as string[] } : null, onDraft)
  // Có câu cần một mảnh hai lần, như tên thẻ mở và thẻ đóng: mảnh đó chạm được đủ số lần.
  const spent = (token: string) => filled.filter((f) => f === token).length >= Math.max(1, ...q.accepts.map((a) => a.filter((t) => t === token).length))
  const put = (token: string) => {
    if (spent(token)) return setFilled(filled.map((f) => (f === token ? null : f)))
    const at = filled.indexOf(null)
    if (at < 0) return
    play('pick', at)
    setFilled(filled.map((f, i) => (i === at ? token : f)))
  }
  useDigits(shown.options.length, !resolution, (i) => put(shown.options[i]!))
  const shownTokens = resolution ? q.accepts[0]! : filled
  const mine = resolution?.answer?.kind === 'forge' ? resolution.answer.tokens : null
  return (
    <>
      <Code
        lines={q.template}
        slot={(i) => {
          const token = shownTokens[i] ?? null
          const state = resolution ? 'slot-right' : token ? 'slot-full' : filled.indexOf(null) === i ? 'slot-next' : ''
          return (
            <button type="button" className={`slot ${state}`} disabled={!!resolution || !token} aria-label={token ? `Gỡ mảnh ${token}` : `Chỗ trống ${i + 1}`}
              onClick={() => { play('drop'); setFilled(filled.map((f, k) => (k === i ? null : f))) }}>
              {token ? highlight(token) : ' '}
            </button>
          )
        }}
      />
      {resolution && !resolution.correct && mine && <p className="mine">Bạn ghép: {mine.map((t, i) => <code key={i}>{t}</code>)}</p>}
      {!resolution && (
        <>
          <div className="tokens">
            {shown.options.map((t) => (
              <button key={t} type="button" className="token" aria-pressed={spent(t)} onClick={() => put(t)}><code>{highlight(t)}</code></button>
            ))}
          </div>
          <button type="button" className="go" disabled={!ready} onClick={() => onAnswer({ kind: 'forge', tokens: filled as string[] })}>{ready ? 'Rèn!' : 'Chạm mảnh để lắp vào chỗ trống'}</button>
        </>
      )}
    </>
  )
}

export function RequestChip({ request }: { request: PipeRequest }) {
  return <span className="chip">{request.say ? <span>{request.say}</span> : <code>{request.label}</code>}<b className={`code-${String(request.expect)[0]}`}>{request.expect}</b></span>
}

/** Danh sách kéo thả. Kéo để dời, hoặc chạm hai hộp để đổi chỗ. */
export function PipeList({ items, onChange, run }: { items: PipeItem[]; onChange?: (items: PipeItem[]) => void; run?: PipeRun | null }) {
  const list = useRef<HTMLOListElement>(null)
  const [drag, setDrag] = useState<{ id: string; dy: number } | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const start = useRef<{ y: number; index: number; moved: boolean; height: number } | null>(null)

  const down = (e: PointerEvent, index: number) => {
    if (!onChange) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const height = list.current!.children[0]!.getBoundingClientRect().height + 6
    start.current = { y: e.clientY, index, moved: false, height }
    setDrag({ id: items[index]!.id, dy: 0 })
  }
  const move = (e: PointerEvent) => {
    const s = start.current
    if (!s || !drag || !onChange) return
    const dy = e.clientY - s.y
    if (Math.abs(dy) > 7) s.moved = true
    const shift = Math.max(-s.index, Math.min(items.length - 1 - s.index, Math.round(dy / s.height)))
    if (shift !== 0) {
      const next = [...items]
      const [item] = next.splice(s.index, 1)
      next.splice(s.index + shift, 0, item!)
      s.y += shift * s.height
      s.index += shift
      play('pick', s.index)
      onChange(next)
    }
    setDrag({ id: drag.id, dy: e.clientY - s.y })
  }
  const up = () => {
    const s = start.current
    if (s && drag && !s.moved && onChange) {
      if (chosen && chosen !== drag.id) {
        const [a, b] = [items.findIndex((i) => i.id === chosen), s.index]
        const next = [...items]
        ;[next[a], next[b]] = [next[b]!, next[a]!]
        play('pick', b)
        onChange(next)
        setChosen(null)
      } else {
        play('tap')
        setChosen(chosen ? null : drag.id)
      }
    }
    start.current = null
    setDrag(null)
  }

  // Khi danh sách dài hơn khung thì chỉ tay nắm mới kéo được, phần còn lại để cuộn.
  useEffect(() => {
    const box = list.current!.closest('.panel-body, .brief-card')
    if (!box) return
    const check = () => list.current?.classList.toggle('pipes-scroll', box.scrollHeight > box.clientHeight + 2)
    const observer = new ResizeObserver(check)
    observer.observe(box)
    check()
    return () => observer.disconnect()
  }, [])

  return (
    <ol className="pipes" ref={list}>
      {items.map((item, i) => {
        const step = run?.steps.find((s) => s.itemId === item.id)
        const moving = drag?.id === item.id
        return (
          <li key={item.id}
            className={`pipe ${moving ? 'pipe-drag' : ''} ${chosen === item.id ? 'pipe-chosen' : ''} ${run ? `pipe-${step ? step.kind : 'none'}` : ''} ${run && step?.kind === 'answer' && !run.ok ? 'pipe-bad' : ''}`}
            style={moving && drag.dy ? { transform: `translateY(${drag.dy}px)` } : undefined}
            onPointerDown={onChange && ((e) => down(e, i))} onPointerMove={onChange && move} onPointerUp={onChange && up} onPointerCancel={onChange && (() => { start.current = null; setDrag(null) })}>
            {onChange && <span className="grip" aria-hidden />}
            <span className="pipe-name">{item.say && <b>{item.say}</b>}<code>{highlight(item.code)}</code></span>
            {run && <small>{step?.note ?? 'không tới lượt'}</small>}
          </li>
        )
      })}
    </ol>
  )
}

export function RunLine({ run }: { run: PipeRun }) {
  return (
    <p className={`run ${run.ok ? 'run-ok' : 'run-bad'}`}>
      {run.request.say ? <span>{run.request.say}</span> : <code>{run.request.label}</code>} <span>→</span> <b>{run.status} {run.json ? 'JSON' : 'HTML'}</b>
      {!run.ok && <em>phải là {run.request.expect} JSON</em>}
    </p>
  )
}

function Order({ shown, resolution, onAnswer, onDraft, onPreview }: PanelProps) {
  const q = shown.q as QuestionOf<'order'>
  const byId = (ids: string[]) => ids.map((id) => q.items.find((i) => i.id === id)!)
  const [items, setItems] = useState(() => byId(shown.items))
  // Chưa dời hộp nào thì chưa phải là bài làm.
  const [touched, setTouched] = useState(false)
  useDraft(touched ? { kind: 'order', ids: items.map((i) => i.id) } : null, onDraft)
  const preview = useRef(onPreview)
  useEffect(() => {
    preview.current?.(items)
  }, [items])
  const run = resolution ? mostTellingRun(items, q.simulate) : null
  return (
    <>
      {!resolution && <div className="chips" aria-label="Các request sẽ được bắn thử">{q.simulate.map((r) => <RequestChip key={r.label} request={r} />)}</div>}
      <PipeList items={items} run={run} onChange={resolution ? undefined : (next) => { setTouched(true); setItems(next) }} />
      {run && <RunLine run={run} />}
      {!resolution && <button type="button" className="go" onClick={() => onAnswer({ kind: 'order', ids: items.map((i) => i.id) })}>Bắn request!</button>}
    </>
  )
}

const ORAL = [['what', 'Làm gì'], ['why', 'Vì sao'], ['test', 'Test nào bắt']] as const

function Oral({ shown, resolution, onAnswer }: PanelProps) {
  const q = shown.q as QuestionOf<'oral'>
  const [said, setSaid] = useState<Partial<Record<'what' | 'why' | 'test', string>>>({})
  const next = ORAL.findIndex(([k]) => !said[k])
  const at = next < 0 ? 2 : next
  const [key, name] = ORAL[at]!
  const options = shown.parts![key]
  const pick = (o: string) => {
    const all = { ...said, [key]: o }
    setSaid(all)
    if (at === 2) onAnswer({ kind: 'oral', what: all.what!, why: all.why!, test: all.test! })
    else play('pick', at * 2)
  }
  useDigits(3, !resolution, (i) => pick(options[i]!))
  const given = resolution?.answer?.kind === 'oral' ? resolution.answer : null
  return (
    <>
      <Code lines={wrapLine(q.line)} />
      {resolution ? (
        <ul className="oral-sum">
          {ORAL.map(([k, label]) => {
            const ok = given?.[k] === q.parts[k].ok
            return <li key={k} className={ok ? 'said-ok' : 'said-bad'}><b>{label}</b>{!ok && given?.[k] && <s>{given[k]}</s>}<span>{q.parts[k].ok}</span></li>
          })}
        </ul>
      ) : (
        <>
          <ol className="oral-steps">
            {ORAL.map(([k, label], i) => (
              <li key={k} className={i === at ? 'now' : i < at ? 'done' : ''}>
                <button type="button" disabled={i >= at} onClick={() => setSaid(Object.fromEntries(ORAL.slice(0, i).map(([p]) => [p, said[p]])))}>{label}</button>
              </li>
            ))}
          </ol>
          <div className="choices" key={key} aria-label={name}>
            {options.map((o, i) => <button key={o} type="button" className="choice" onClick={() => pick(o)}><kbd>{i + 1}</kbd><span>{o}</span></button>)}
          </div>
        </>
      )}
    </>
  )
}

/** Dòng code dài thì ngắt ở dấu phẩy hay dấu cách để không phải cuộn ngang. */
export function wrapLine(line: string, max = 38): string[] {
  if (line.length <= max) return [line]
  const cut = Math.max(line.lastIndexOf(', ', max - 1) + 1, 0) || line.lastIndexOf(' ', max)
  return cut <= 0 ? [line] : [line.slice(0, cut), ...wrapLine(`  ${line.slice(cut).trim()}`, max)]
}

/** Phần giữa của bảng: đề, code, và chỗ để trả lời. */
export function QuestionPanel(props: PanelProps) {
  const { q } = props.shown
  const View = { parry: Pick, trace: Pick, spot: Spot, forge: Forge, order: Order, oral: Oral }[q.kind] as (p: PanelProps) => ReactNode
  return (
    <div className={`question question-${q.kind}`}>
      <p className="prompt"><Say>{q.prompt}</Say></p>
      {q.pic && <Scene pic={q.pic} />}
      <View {...props} />
      {props.friends}
    </div>
  )
}

const sentence = (s: string) => (/[.?!]$/.test(s) ? `${s} ` : `${s}. `)

/** Lời giải thích sau mỗi câu: đúng ngắn gọn, sai thì nói rõ vì sao cái vừa chọn là sai. */
export function Verdict({ shown, resolution, gentle, onNext, friends }: { friends?: ReactNode; shown: Presented; resolution: Resolution; gentle?: boolean; onNext: () => void }) {
  const { q } = shown
  const { correct, timedOut, why, answer, crit, damage } = resolution
  const chosen = answer && 'choice' in answer ? answer.choice : answer?.kind === 'spot' ? `Dòng ${answer.line}` : answer?.kind === 'oral' && q.kind === 'oral' ? ORAL.map(([k]) => (answer[k] === q.parts[k].ok ? null : answer[k])).find((x) => x) ?? null : null
  const right = q.kind === 'parry' || q.kind === 'trace' ? q.answer : null
  const piece = !correct && q.kind === 'forge' && answer?.kind === 'forge' ? forgeMiss(q, answer.tokens) : null
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    // Lời giải thích là thứ cần đọc nhất lúc này: không để nó nằm khuất bên dưới.
    const body = box.current!.closest('.panel-body')
    if (body) body.scrollTo({ top: Math.min(body.scrollHeight - body.clientHeight, box.current!.offsetTop - 60), behavior: 'smooth' })
  }, [])
  return (
    <section ref={box} className={`verdict ${correct ? 'verdict-ok' : 'verdict-bad'}`} aria-live="polite">
      <h3>{timedOut ? (correct ? 'Hết giờ, mà vẫn đúng!' : 'Hết giờ') : correct ? (damage === 0 ? 'Đúng, nhờ lời giải' : crit ? 'Chí mạng!' : gentle ? 'Đúng rồi!' : 'Trúng đòn!') : gentle ? 'Chưa đúng, không sao!' : 'Dính đòn'}</h3>
      {piece && <p className="why-wrong"><code>{highlight(piece.token)}</code> {piece.home === null ? `không hợp ở ô số ${piece.at + 1}. ` : `là mảnh đúng, nhưng chỗ của nó là ô số ${piece.home + 1}, không phải ô số ${piece.at + 1}. `}{why && <Say>{why}</Say>}</p>}
      {!correct && !piece && (why || chosen) && <p className="why-wrong">{chosen && <b>{sentence(chosen)}</b>}{why && <Say>{why}</Say>}</p>}
      {q.kind === 'trace' && <pre className="reveal">{q.reveal.join('\n')}</pre>}
      <p className="why-right">{right && <b>{sentence(right)}</b>}<Say>{q.explain}</Say></p>
      {!correct && q.plain && <p className="plain"><b>Nói dễ hiểu</b><span>{q.plain}</span></p>}
      {q.kind === 'spot' && <p className="fix"><span>Sửa</span><code>{highlight(q.fix)}</code></p>}
      {friends}
      <div className="foot"><button type="button" className="go go-next" onClick={onNext} ref={(b) => b?.focus({ preventScroll: true })}>Đánh tiếp</button></div>
    </section>
  )
}
