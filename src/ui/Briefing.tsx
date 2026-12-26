import { Fragment, useState } from 'react'
import { play } from '../audio'
import type { BriefingCard, Level, World } from '../content/schema'
import { runPipeline, type PipeRun } from '../engine/pipeline'
import { TuTin } from './art'
import { Code } from './Code'
import { Friends } from './Friends'
import { PipeList, RequestChip, RunLine } from './QuestionPanel'
import { Say } from './Words'

type Demo<T extends BriefingCard['demo']['type']> = Extract<BriefingCard['demo'], { type: T }>

/** Nhãn code dài thì xuống dòng sau dấu / . ( chứ không gãy giữa từ. */
const soft = (text: string) => text.split(/(?<=[/.(_=])|(?<=[a-z])(?=[A-Z])/).map((part, i) => <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>)

function Gate({ demo }: { demo: Demo<'gate'> }) {
  const [at, setAt] = useState<number | null>(null)
  const card = at === null ? null : demo.cards[at]!
  return (
    <>
      <div className={`gate ${card ? (card.ok ? 'gate-open' : 'gate-shut') : ''}`} key={at}>
        <span className={`gate-pass ${(card?.label.length ?? 0) > 13 ? 'gate-long' : ''}`}>{card ? soft(card.label) : '?'}</span>
        <span className="gate-door" aria-hidden><i /><i /></span>
        <b className="gate-out">{card?.out ?? '…'}</b>
      </div>
      <p className="demo-note">{card?.note ?? demo.ask}</p>
      <div className="demo-picks">
        {demo.cards.map((c, i) => <button key={c.label} type="button" className="token" aria-pressed={i === at} onClick={() => { play(c.ok ? 'pick' : 'drop', 4); setAt(i) }}>{c.label}</button>)}
      </div>
    </>
  )
}

function Compare({ demo }: { demo: Demo<'compare'> }) {
  const [seen, setSeen] = useState<Set<'a' | 'b'>>(new Set())
  const both = seen.size === 2
  const same = demo.a.rows.join('\n') === demo.b.rows.join('\n')
  return (
    <>
      <div className={`compare ${both ? (same ? 'compare-same' : 'compare-not') : ''}`}>
        {(['a', 'b'] as const).map((k) => (
          <button key={k} type="button" className="compare-side" aria-pressed={seen.has(k)} onClick={() => { play('pick', seen.size * 3); setSeen(new Set([...seen, k])) }}>
            <b>{demo[k].label}</b>
            {seen.has(k) ? demo[k].rows.map((r, i) => <code key={i}>{r}</code>) : <span className="tapme">Hỏi thử</span>}
          </button>
        ))}
        {both && <span className="compare-eq" aria-hidden>{same ? '=' : '≠'}</span>}
      </div>
      <p className="demo-note">{both ? demo.note : demo.ask}</p>
    </>
  )
}

function Pipeline({ demo }: { demo: Demo<'pipeline'> }) {
  const [items, setItems] = useState(demo.items)
  const [run, setRun] = useState<PipeRun | null>(null)
  return (
    <>
      <div className="chips"><RequestChip request={demo.request} /></div>
      <PipeList items={items} run={run} onChange={(next) => { setItems(next); setRun(null) }} />
      {run && <RunLine run={run} />}
      <p className="demo-note">{run?.ok ? demo.note : demo.ask}</p>
      <div className="demo-picks"><button type="button" className="token token-hot" onClick={() => { const r = runPipeline(items, demo.request); play(r.ok ? 'parry' : 'boom'); setRun(r) }}>Bắn request</button></div>
    </>
  )
}

function Sql({ demo }: { demo: Demo<'sql'> }) {
  const [at, setAt] = useState<number | null>(null)
  const input = at === null ? null : demo.inputs[at]!
  const lines = demo.safe ? demo.template : demo.template.map((l) => l.replace('{q}', input?.value ?? '…'))
  return (
    <>
      <Code lines={lines} marks={!demo.safe && input && !input.ok ? { [demo.template.findIndex((l) => l.includes('{q}')) + 1]: 'wrong' } : {}} />
      {demo.safe && <p className="params"><span>$1</span><code>{input?.value ?? '…'}</code><span>$2</span><code>ha</code></p>}
      <p className={`sql-out ${input ? (input.ok ? 'run-ok' : 'run-bad') : ''}`}>{input ? input.out : demo.ask}</p>
      <div className="demo-picks">
        {demo.inputs.map((c, i) => <button key={c.label} type="button" className="token" aria-pressed={i === at} onClick={() => { play(c.ok ? 'pick' : 'miss', 4); setAt(i) }}><code>{c.label}</code></button>)}
      </div>
    </>
  )
}

/** Hướng dẫn cơ chế: tối đa ba thẻ, thẻ nào cũng có thứ để chạm vào. */
export function Briefing({ level, world, onDone }: { level: Level; world: World['scene']; onDone: () => void }) {
  const [page, setPage] = useState(0)
  const card = level.briefing[page]!
  const last = page === level.briefing.length - 1
  const { demo } = card
  return (
    <div className="briefing">
      <header>
        <TuTin mood={page === 0 ? 'smug' : 'happy'} size={54} />
        <ol className="dots" aria-label={`Thẻ ${page + 1} trên ${level.briefing.length}`}>{level.briefing.map((_, i) => <li key={i} className={i <= page ? 'on' : ''} />)}</ol>
        <button type="button" className="link" onClick={onDone}>Bỏ qua</button>
      </header>
      <div className="brief-card" key={page}>
        <p className="brief-text"><Say>{card.text}</Say></p>
        <div className="demo">
          {demo.type === 'gate' && <Gate demo={demo} />}
          {demo.type === 'compare' && <Compare demo={demo} />}
          {demo.type === 'pipeline' && <Pipeline demo={demo} />}
          {demo.type === 'sql' && <Sql demo={demo} />}
        </div>
        <Friends mood="calm" scene={world} />
      </div>
      <button type="button" className="go" onClick={() => { play('tap'); if (last) onDone(); else setPage(page + 1) }}>{last ? 'Vào trận!' : 'Tiếp'}</button>
    </div>
  )
}
