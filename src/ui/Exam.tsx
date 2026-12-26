import { useCallback, useEffect, useRef, useState } from 'react'
import { play } from '../audio'
import { catalog } from '../content'
import type { Question } from '../content/schema'
import { answerText, buildExam, EXAM_MINUTES, examScore, PARTS, type ExamItem } from '../engine/exam'
import { judge, type Answer } from '../engine/judges'
import { present, type Presented } from '../engine/picker'
import { Rng } from '../engine/rng'
import { review } from '../engine/srs'
import { daysLeft } from '../save/calendar'
import { TuTin } from './art'
import { Code } from './Code'
import { QuestionPanel, wrapLine } from './QuestionPanel'
import { Leave } from './Leave'
import { useStore } from './store'
import { useBack } from './useBack'
import { Say } from './Words'

interface Sheet { items: ExamItem[]; shown: Presented[]; ends: number }

/** Đề đang làm dở: lỡ tải lại trang hay máy tắt app thì vào lại vẫn còn. Cùng hạt giống thì ra cùng một đề. */
const DRAFT = 'lgtm-exam'
const LATE = 12 * 3600_000
interface Draft { seed: number; levels: string[]; ends: number; answers: (Answer | null)[]; /** Mã từng câu: bản game mới đổi câu hỏi thì đề cũ không còn khớp với bài làm. */ ids?: string[] }
const readDraft = (): Draft | null => {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? 'null') as Draft | null
    // Quá giờ trong lúc đóng game thì mở ra là nộp luôn những gì đã làm; để lâu quá thì bỏ.
    return d && d.ends > Date.now() - LATE && Array.isArray(d.levels) && Array.isArray(d.answers) ? d : null
  } catch { return null }
}
async function deal(d: Pick<Draft, 'seed' | 'levels'>): Promise<Omit<Sheet, 'ends'>> {
  const levels = await Promise.all(d.levels.flatMap((id) => catalog.find((l) => l.id === id) ?? []).map((l) => l.load()))
  const rng = new Rng(d.seed)
  const items = buildExam(levels, rng)
  return { items, shown: items.map((x) => present(x.q, rng)) }
}

/** Đề thi thử: 20 câu, 30 phút, không gợi ý, nộp bài rồi mới biết đúng sai. */
export function Exam({ onBack, onStudy }: { onBack: () => void; onStudy: (level: string) => void }) {
  const { save, gain } = useStore()
  const learned = catalog.filter((l) => save.levels[l.id]?.learned || save.levels[l.id]?.wins)
  const enough = learned.length >= 5
  const [wide, setWide] = useState(!enough)
  const [loading, setLoading] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [answers, setAnswers] = useState<(Answer | null)[]>([])
  const [at, setAt] = useState(0)
  const [done, setDone] = useState(false)
  const [asking, setAsking] = useState(false)
  const [left, setLeft] = useState(EXAM_MINUTES * 60)
  const [draft, setDraft] = useState<Omit<Draft, 'answers' | 'ids'> | null>(null)
  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash

  const start = async () => {
    play('swing')
    setLoading(true)
    const d = { seed: Math.floor(Math.random() * 2 ** 31), levels: (wide ? catalog : learned).map((l) => l.id) }
    const paper = await deal(d)
    const ends = Date.now() + EXAM_MINUTES * 60_000
    setDraft({ ...d, ends })
    setAnswers(paper.items.map(() => null))
    setAt(0)
    setDone(false)
    setAsking(false)
    setLeft(EXAM_MINUTES * 60)
    setSheet({ ...paper, ends })
    setLoading(false)
  }

  // Vào lại mà còn đề dở thì mở tiếp đúng đề đó.
  useEffect(() => {
    const d = readDraft()
    if (!d) return
    let alive = true
    void deal(d).then((paper) => {
      if (!alive) return
      if (paper.items.length !== d.answers.length || (d.ids && paper.items.some((x, i) => x.q.id !== d.ids![i]))) return localStorage.removeItem(DRAFT)
      setAnswers(d.answers)
      setAt(Math.max(0, d.answers.findIndex((a) => !a)))
      setLeft(Math.max(0, Math.ceil((d.ends - Date.now()) / 1000)))
      setDraft(d)
      setSheet({ ...paper, ends: d.ends })
    }).catch(() => localStorage.removeItem(DRAFT))
    return () => { alive = false }
  }, [])
  const live = sheet !== null && !done
  useEffect(() => { if (live && draft) localStorage.setItem(DRAFT, JSON.stringify({ ...draft, ids: sheet.items.map((x) => x.q.id), answers })) }, [live, draft, answers, sheet])
  const [leaving, setLeaving] = useState(false)
  const ask = () => { play('tap'); setLeaving(true) }
  useBack(leaving ? () => setLeaving(false) : live ? ask : null)

  const root = useRef<HTMLElement>(null)

  /** Câu đang mở đã làm đủ mà chưa bấm nút: hết giờ thì nộp luôn. */
  const work = useRef<Answer | null>(null)

  const finish = useCallback((late = false) => {
    if (!sheet || done) return
    const all = late && work.current ? answers.map((a, i) => (i === at ? work.current : a)) : answers
    setAnswers(all)
    play('win')
    localStorage.removeItem(DRAFT)
    setLeaving(false)
    const now = Date.now()
    const right = sheet.items.map((x, i) => !!all[i] && judge(x.q, all[i]).correct)
    const { score } = examScore(sheet.items, right)
    gain({ tally: { exam: 1, right: right.filter(Boolean).length }, change: (v) => {
      const cards = { ...v.cards }
      // Câu bỏ trống không phải là câu sai: chưa kịp làm thì đừng kéo thẻ nhớ xuống.
      sheet.items.forEach((x, i) => { if (all[i]) cards[x.q.needs[0]!] = review(cards[x.q.needs[0]!], right[i]!, now, daysLeft(v.examDate, new Date(now))) })
      return { ...v, cards, exams: [...(v.exams ?? []), { at: now, score }].slice(-20) }
    } })
    setDone(true)
    void root.current?.scrollTo({ top: 0 })
  }, [sheet, done, answers, at, gain])

  // Đồng hồ tính theo giờ thật nên khoá màn hình rồi mở lại vẫn đúng.
  const end = useRef(finish)
  useEffect(() => { end.current = finish })
  useEffect(() => {
    if (!sheet || done) return
    const timer = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((sheet.ends - Date.now()) / 1000))
      setLeft(s)
      if (s === 0) end.current(true)
    }, 500)
    return () => window.clearInterval(timer)
  }, [sheet, done])

  const blank = answers.filter((a) => !a).length
  const go = (i: number) => { work.current = null; setAsking(false); setAt(i); void root.current?.scrollTo({ top: 0 }) }
  const give = (a: Answer) => {
    play('pick', 4)
    const all = answers.map((x, i) => (i === at ? a : x))
    setAnswers(all)
    const next = [...all.keys()].map((i) => (at + 1 + i) % all.length).find((i) => !all[i])
    if (next === undefined) setAsking(true)
    else go(next)
  }
  const item = sheet?.items[at]
  const part = PARTS.find((p) => p.id === item?.part)

  return (
    <main ref={root} className="codex viva exam">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={live ? ask : onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Đề thi thử</h1>
        {sheet && !done && <span className={`count exam-clock ${left < 300 ? 'exam-late' : ''}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
      </header>

      {leaving && <Leave title="Bỏ đề đang làm?" say="Bài làm tới đây sẽ mất, không tính điểm." stay="Làm tiếp" onStay={() => setLeaving(false)} onLeave={() => { localStorage.removeItem(DRAFT); onBack() }} />}
      {!sheet && (
        <section className="viva-card">
          <TuTin mood="think" size={84} />
          <h2>20 câu, 30 phút, không gợi ý</h2>
          <p>Giống phòng thi thật: làm hết rồi nộp, <b>nộp xong mới biết đúng sai</b>. Câu khó thì để đó, bấm số câu để quay lại.</p>
          <ul className="exam-parts">{PARTS.map((p) => <li key={p.id}><b>{p.name}</b><span>{p.count} câu, {String(p.points).replace('.', ',')} điểm</span></li>)}</ul>
          <div className="viva-from">
            <button type="button" className="token" aria-pressed={!wide} disabled={!enough} onClick={() => setWide(false)}>{enough ? `Các màn đã học (${learned.length})` : 'Học đủ 5 màn thì mở phần này'}</button>
            <button type="button" className="token" aria-pressed={wide} onClick={() => setWide(true)}>Tất cả ({catalog.length})</button>
          </div>
          {save.exams?.length ? <p className="viva-dim">Các lần trước: {save.exams.slice(-5).map((e) => e.score.toFixed(1).replace('.', ',')).join(' → ')}</p> : null}
          <button type="button" className="go" disabled={loading} onClick={() => void start().catch(setCrash)}>{loading ? 'Đang phát đề…' : 'Bóc đề'}</button>
        </section>
      )}

      {sheet && !done && item && (
        <>
          <nav className="exam-nav" aria-label="Các câu">
            {sheet.items.map((x, i) => <button key={x.q.id} type="button" aria-current={i === at && !asking} className={answers[i] ? 'exam-did' : ''} aria-label={`Câu ${i + 1}${answers[i] ? ', đã làm' : ''}`} onClick={() => { play('tap'); go(i) }}>{i + 1}</button>)}
          </nav>
          {asking ? (
            <section className="viva-card">
              <h2>{blank === 0 ? 'Làm hết rồi. Nộp bài chưa?' : `Còn ${blank} câu trống. Vẫn nộp chứ?`}</h2>
              <p>Bấm số câu ở trên để xem lại và đổi đáp án.</p>
              <div className="row row-end"><button type="button" className="ghost" onClick={() => go(blank === 0 ? 0 : answers.findIndex((a) => !a))}>Xem lại</button><button type="button" className="go" onClick={() => finish()}>Nộp bài</button></div>
            </section>
          ) : (
            <section className="viva-card exam-ask" key={`${item.q.id}-${answers[at] ? 1 : 0}`}>
              <small className="where">Câu {at + 1} · {part!.name}</small>
              <QuestionPanel shown={sheet.shown[at]!} resolution={null} onAnswer={give} onDraft={(a) => { work.current = a }} />
              {answers[at] && <p className="exam-mine"><b>Bạn đã chọn:</b> {answerText(item.q, answers[at]).join(' · ')}<br />Chọn lại thì đổi đáp án.</p>}
              <div className="row row-end">
                <button type="button" className="link" onClick={() => { play('tap'); setAsking(true) }}>Nộp bài</button>
                <button type="button" className="ghost" onClick={() => { play('tap'); go((at + 1) % sheet.items.length) }}>Để sau</button>
              </div>
            </section>
          )}
        </>
      )}

      {sheet && done && <Report sheet={sheet} answers={answers} onBack={onBack} onStudy={onStudy} onAgain={() => { setSheet(null); setDone(false) }} />}
    </main>
  )
}

/** Phần code của đề, để xem lại mà không phải nhớ. */
const sheetCode = (q: Question): string[] => (q.kind === 'forge' ? q.template : q.kind === 'oral' ? wrapLine(q.line) : q.kind === 'order' ? [] : (q.code ?? []))

function Report({ sheet, answers, onBack, onStudy, onAgain }: { sheet: Sheet; answers: (Answer | null)[]; onBack: () => void; onStudy: (level: string) => void; onAgain: () => void }) {
  const marks = sheet.items.map((x, i) => (answers[i] ? judge(x.q, answers[i]) : { correct: false, why: null }))
  const { parts, score } = examScore(sheet.items, marks.map((m) => m.correct))
  const wrong = sheet.items.map((x, i) => ({ ...x, i, mark: marks[i]!, mine: answers[i] ?? null })).filter((x) => !x.mark.correct)
  return (
    <>
      <section className="viva-card">
        <p className="exam-score"><b>{score.toFixed(1).replace('.', ',')}</b><span>trên 10. {score >= 8.5 ? 'Vào phòng thi được rồi!' : score >= 6.5 ? 'Khá đấy. Xem lại mấy câu dưới đây là lên.' : 'Chưa sao, sai ở đây thì khỏi sai ở phòng thi.'}</span></p>
        <ul className="exam-bars">{parts.map((p) => <li key={p.id}><span><b>{p.name}</b>{p.right}/{p.total}</span><i style={{ '--v': p.total ? p.right / p.total : 0 } as React.CSSProperties} /></li>)}</ul>
        <div className="row row-end"><button type="button" className="ghost" onClick={onBack}>Về phòng chơi</button><button type="button" className="go" onClick={onAgain}>Đề khác</button></div>
      </section>
      {wrong.length > 0 && <h2 className="exam-h">Xem lại {wrong.length} câu chưa đúng</h2>}
      {wrong.map(({ q, i, mark, mine, level }) => (
        <details key={q.id} className="viva-card exam-wrong">
          <summary><b>Câu {i + 1}</b><span>{q.prompt}</span></summary>
          {sheetCode(q).length > 0 && <Code lines={sheetCode(q)} marks={q.kind === 'spot' ? Object.fromEntries(q.answerLines.map((n) => [n, 'right' as const])) : {}} />}
          <div className="exam-said exam-no"><b>{mine ? 'Bạn chọn' : 'Bạn để trống'}</b>{mine && answerText(q, mine).map((t, k) => <code key={k}>{t}</code>)}{mark.why && <p><Say>{mark.why}</Say></p>}</div>
          <div className="exam-said exam-yes"><b>Đáp án</b>{answerText(q).map((t, k) => <code key={k}>{t}</code>)}<p><Say>{q.explain}</Say></p></div>
          <button type="button" className="ghost" onClick={() => onStudy(level)}>Học lại: {catalog.find((l) => l.id === level)!.title}</button>
        </details>
      ))}
    </>
  )
}
