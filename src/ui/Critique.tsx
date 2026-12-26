import { useMemo, useRef, useState } from 'react'
import { play } from '../audio'
import { FLAWS, specCases, type FlawKind, type SpecCase } from '../content/specs'
import { critiqueScore, markLines } from '../engine/critique'
import { review } from '../engine/srs'
import { daysLeft } from '../save/calendar'
import { Coin, poster, TuTin } from './art'
import { Leave } from './Leave'
import { useStore } from './store'
import { useBack } from './useBack'
import { Say } from './Words'

const CHECKS = ['Có quyết định rõ', 'Có con số hoặc mã trả lời', 'Có ví dụ gửi và nhận'] as const
/** Viết lại hai câu là đủ mỏi tay mà vẫn nhớ. */
const REWRITES = 2
const EMPTY = { text: '', open: false, checks: [false, false, false] }
const KINDS = Object.keys(FLAWS) as FlawKind[]

type Step = 'find' | 'found' | 'name' | 'write' | 'end'

/** Phòng Phản Biện: gạch câu hở trong spec, gọi tên kiểu hở, rồi tự viết lại và tự chấm. Đúng việc của phần B đề thi. */
export function Critique({ onBack }: { onBack: () => void }) {
  const { save } = useStore()
  const [spec, setSpec] = useState<SpecCase | null>(null)
  const [run, setRun] = useState(0)
  const best = (id: string) => save.critique?.[id]
  const next = specCases.find((c) => best(c.id) === undefined) ?? specCases.toSorted((a, b) => best(a.id)! - best(b.id)!)[0]!
  const [ended, setEnded] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const ask = () => { play('tap'); setLeaving(true) }
  const busy = spec !== null && !ended
  useBack(leaving ? () => setLeaving(false) : busy ? ask : spec ? () => setSpec(null) : null)
  const open = (c: SpecCase) => { play('swing'); setRun(run + 1); setEnded(false); setSpec(c) }
  return (
    <main className="codex viva critique">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={() => { if (busy) ask(); else if (spec) setSpec(null); else { play('tap'); onBack() } }}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Phòng Phản Biện</h1>
      </header>
      {leaving && <Leave title="Bỏ đề đang làm?" say="Chỗ đã gạch và câu đang viết sẽ mất." stay="Làm tiếp" onStay={() => setLeaving(false)} onLeave={() => { setLeaving(false); setSpec(null) }} />}
      {spec ? <Trial key={run} spec={spec} onEnd={() => setEnded(true)} onDone={() => setSpec(null)} /> : (
        <>
          <section className="viva-card">
            <TuTin mood="think" size={76} />
            <h2>Đọc yêu cầu, tìm chỗ hở</h2>
            <p>Phần này chiếm <b>35% điểm</b> đề cuối kỳ. Mỗi đề là một tờ yêu cầu của khách. Có câu tốt, có câu hở. Bạn <b>gạch câu hở</b>, <b>gọi tên</b> chỗ hở, rồi <b>viết lại</b> cho rõ.</p>
            <ul className="critique-kinds">{KINDS.map((k) => <li key={k} className={`kind-${k}`}><b>{FLAWS[k].name}</b>{FLAWS[k].ask}</li>)}</ul>
            <button type="button" className="go" onClick={() => open(next)}>Mở đề: {next.title}</button>
          </section>
          <ol className="critique-list">{specCases.map((c, i) => <li key={c.id}><button type="button" className="pair" onClick={() => open(c)}><span>{i + 1}. {c.title}</span><small>{best(c.id) === undefined ? 'Chưa làm' : `${best(c.id)!.toFixed(1).replace('.', ',')} điểm`}</small></button></li>)}</ol>
        </>
      )}
    </main>
  )
}

function Trial({ spec, onEnd, onDone }: { spec: SpecCase; onEnd: () => void; onDone: () => void }) {
  const { save, gain } = useStore()
  const [step, setStep] = useState<Step>('find')
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set())
  const [kinds, setKinds] = useState<Record<number, FlawKind>>({})
  const [wrote, setWrote] = useState<{ text: string; open: boolean; checks: boolean[] }[]>([])
  const [at, setAt] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  const flawed = useMemo(() => spec.lines.flatMap((l, i) => (l.flaw ? [i] : [])), [spec])
  const marks = markLines(spec, picked)
  // Câu bị sót thì đáng viết lại nhất, rồi tới câu gọi tên sai.
  const targets = useMemo(() => [...flawed].sort((a, b) => Number(picked.has(a)) - Number(picked.has(b)) || Number(kinds[a] === spec.lines[a]!.flaw!.kind) - Number(kinds[b] === spec.lines[b]!.flaw!.kind)).slice(0, REWRITES), [flawed, picked, kinds, spec])
  const result = { picked, kinds, rewrites: wrote.map((w) => w.checks.filter(Boolean).length) }
  const hp = step === 'find' ? 1 : step === 'end' ? 1 - critiqueScore(spec, result) / 10 : 1 - critiqueScore(spec, { ...result, rewrites: wrote.map((w) => w.checks.filter(Boolean).length) }) / 10
  const go = (s: Step, i = 0) => { setStep(s); setAt(i); top.current?.scrollIntoView({ block: 'start' }) }

  const toggle = (i: number) => {
    play(picked.has(i) ? 'drop' : 'pick', 3)
    setPicked(new Set(picked.has(i) ? [...picked].filter((x) => x !== i) : [...picked, i]))
  }
  const name = (k: FlawKind) => {
    const i = flawed[at]!
    if (kinds[i]) return
    play(k === spec.lines[i]!.flaw!.kind ? 'crit' : 'miss')
    setKinds({ ...kinds, [i]: k })
  }
  const edit = (change: Partial<(typeof wrote)[number]>) => setWrote(targets.map((_, i) => ({ ...(wrote[i] ?? EMPTY), ...(i === at ? change : {}) })))
  const finish = () => {
    const score = critiqueScore(spec, result)
    play(score >= 6.5 ? 'win' : 'hint')
    const now = Date.now()
    const { got } = gain({ tally: { spec: 1 }, pays: [{ key: `spec:${spec.id}`, amount: score * 8, label: 'Đề phản biện mới' }], change: (v) => {
      const cards = { ...v.cards }
      for (const i of flawed) {
        const id = FLAWS[spec.lines[i]!.flaw!.kind].concept
        cards[id] = review(cards[id], picked.has(i) && kinds[i] === spec.lines[i]!.flaw!.kind, now, daysLeft(v.examDate, new Date(now)))
      }
      return { ...v, cards, critique: { ...v.critique, [spec.id]: Math.max(v.critique?.[spec.id] ?? 0, score) } }
    } })
    setEarned(got.reduce((n, g) => n + g.coins, 0))
    go('end')
    onEnd()
  }
  const [earned, setEarned] = useState(0)
  const [paid] = useState(() => `spec:${spec.id}` in save.wallet.income)

  const line = step === 'name' ? flawed[at]! : step === 'write' ? targets[at]! : 0
  const flaw = spec.lines[line]?.flaw
  const mine = wrote[at] ?? EMPTY
  return (
    <>
      <div className="critique-boss" ref={top}>
        <img src={poster('judge', 'reactor') ?? poster('judge', 'castle')} alt="" />
        <span><b>Quan Toà Spec</b><span className="hp"><span className="hp-seg"><i style={{ transform: `scaleX(${Math.max(0.03, hp)})` }} /></span></span><small>{spec.title}</small></span>
      </div>

      {(step === 'find' || step === 'found') && (
        <section className="viva-card">
          <p className="viva-dim">{spec.story}</p>
          <h2>{step === 'find' ? 'Chạm vào những câu còn hở' : `Bắt được ${marks.hit.length} trên ${flawed.length} câu hở${marks.false.length ? `, gạch oan ${marks.false.length}` : ''}`}</h2>
          <ol className="spec">
            {spec.lines.map((l, i) => {
              const state = step === 'find' ? '' : l.flaw ? (picked.has(i) ? 'spec-hit' : 'spec-missed') : picked.has(i) ? 'spec-false' : ''
              return (
                <li key={i} className={state}>
                  <button type="button" disabled={step === 'found'} aria-pressed={picked.has(i)} onClick={() => toggle(i)}><i>{i + 1}</i><span>{l.text}</span></button>
                  {state === 'spec-false' && <p><b>Câu này ổn.</b> <Say>{l.good ?? ''}</Say></p>}
                  {state === 'spec-missed' && <p><b>Sót câu này.</b> <Say>{l.flaw!.why}</Say></p>}
                </li>
              )
            })}
          </ol>
          {step === 'find' ? <button type="button" className="go" disabled={picked.size === 0} onClick={() => { play('slam'); go('found') }}>{picked.size === 0 ? 'Chưa gạch câu nào' : `Đập búa! Tôi gạch ${picked.size} câu`}</button> : <button type="button" className="go" onClick={() => go('name')}>Gọi tên từng chỗ hở</button>}
        </section>
      )}

      {step === 'name' && flaw && (
        <section className="viva-card" key={line}>
          <small className="where">Gọi tên {at + 1}/{flawed.length}</small>
          <blockquote className="spec-one">{spec.lines[line]!.text}</blockquote>
          <h2>Câu này hở kiểu gì?</h2>
          <div className="critique-pick">
            {KINDS.map((k) => <button key={k} type="button" disabled={!!kinds[line]} className={`kind-${k} ${!kinds[line] ? '' : k === flaw.kind ? 'counter-right' : k === kinds[line] ? 'counter-wrong' : 'counter-dim'}`} onClick={() => name(k)}><b>{FLAWS[k].name}</b><span>{FLAWS[k].ask}</span></button>)}
          </div>
          {kinds[line] && (
            <>
              <p className="spec-why"><Say>{flaw.why}</Say>{flaw.with && <small>Câu {flaw.with}: “{spec.lines[flaw.with - 1]!.text}”</small>}</p>
              <button type="button" className="go" autoFocus onClick={() => (at + 1 < flawed.length ? go('name', at + 1) : go('write'))}>{at + 1 < flawed.length ? 'Câu tiếp' : 'Giờ thì viết lại'}</button>
            </>
          )}
        </section>
      )}

      {step === 'write' && flaw && (
        <section className="viva-card" key={line}>
          <small className="where">Viết lại {at + 1}/{targets.length} · {FLAWS[flaw.kind].name}</small>
          <blockquote className="spec-one">{spec.lines[line]!.text}</blockquote>
          <p className="viva-dim"><Say>{flaw.why}</Say></p>
          <label className="spec-write">Câu của bạn
            <textarea rows={4} value={mine.text} readOnly={mine.open} placeholder="Quyết định gì? Số mấy? Gửi gì thì nhận gì?" onChange={(e) => edit({ text: e.target.value })} />
          </label>
          {!mine.open ? (
            <div className="row row-end">
              <button type="button" className="link" onClick={() => { play('hint'); edit({ open: true }) }}>Chưa nghĩ ra, cho xem mẫu</button>
              <button type="button" className="go" disabled={mine.text.trim().length < 15} onClick={() => { play('slam'); edit({ open: true }) }}>Viết xong, xem mẫu</button>
            </div>
          ) : (
            <>
              <p className="spec-model"><b>Bản mẫu</b><Say>{flaw.model}</Say></p>
              {mine.text.trim().length >= 15 && (
                <>
                  <p className="viva-dim">Câu của bạn đã có gì? Chấm thật lòng, khác chữ với mẫu cũng được:</p>
                  <div className="viva-parts">{CHECKS.map((c, k) => <button key={c} type="button" aria-pressed={mine.checks[k]} onClick={() => { play('pick', k * 2); edit({ checks: mine.checks.map((v, j) => (j === k ? !v : v)) }) }}><i aria-hidden>{mine.checks[k] ? '✓' : ''}</i><span>{c}</span></button>)}</div>
                </>
              )}
              <button type="button" className="go" onClick={() => (at + 1 < targets.length ? go('write', at + 1) : finish())}>{at + 1 < targets.length ? 'Câu tiếp' : 'Xem điểm'}</button>
            </>
          )}
        </section>
      )}

      {step === 'end' && (
        <section className="viva-card">
          <p className="exam-score"><b>{critiqueScore(spec, result).toFixed(1).replace('.', ',')}</b><span>trên 10. {critiqueScore(spec, result) >= 8 ? 'Quan Toà gấp hồ sơ, chịu thua.' : 'Làm lại đề này sau vài hôm sẽ thấy khác.'}</span></p>
          <p className="loot"><Coin /><b>+{earned}</b>{earned === 0 && <span>{paid ? 'Đề này nhận thưởng rồi' : 'Làm đúng thêm vài chỗ là có xu'}</span>}</p>
          <h2>Bản mẫu của cả đề</h2>
          <ol className="spec spec-models">{flawed.map((i) => <li key={i}><p><b>Câu {i + 1} · {FLAWS[spec.lines[i]!.flaw!.kind].name}</b><Say>{spec.lines[i]!.flaw!.model}</Say></p></li>)}</ol>
          <button type="button" className="go" onClick={() => { play('tap'); onDone() }}>Chọn đề khác</button>
        </section>
      )}
    </>
  )
}
