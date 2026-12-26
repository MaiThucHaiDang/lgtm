import { useEffect, useState } from 'react'
import { catalog, worlds } from '../content'
import { tally, worthReplaying, type Tally, type Topic } from '../engine/progress'
import { useStore } from './store'

const LEGEND = [['strong', 'Nhớ khá'], ['learning', 'Đang nhớ'], ['weak', 'Còn yếu'], ['fresh', 'Chưa gặp']] as const

function Bar({ t }: { t: Tally }) {
  return (
    <span className="prog-bar" role="img" aria-label={LEGEND.map(([k, name]) => `${name}: ${t[k]}`).join(', ')}>
      {LEGEND.map(([k]) => t[k] > 0 && <i key={k} className={`prog-${k}`} style={{ flexGrow: t[k] }} />)}
    </span>
  )
}

/** Tiến độ theo chủ đề: thuộc bao nhiêu, yếu chỗ nào, nên đánh màn nào tiếp. */
export function Progress({ onBack, onStudy }: { onBack: () => void; onStudy: (level: string) => void }) {
  const { save } = useStore()
  const [topics, setTopics] = useState<Topic[] | null>(null)
  const [now] = useState(() => Date.now())
  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash
  useEffect(() => {
    let live = true
    Promise.all(catalog.map(async (l) => ({ world: l.world, level: l.id, concepts: (await l.load()).teaches }))).then((t) => live && setTopics(t)).catch(setCrash)
    return () => { live = false }
  }, [])
  const title = (id: string) => catalog.find((l) => l.id === id)!.title
  const again = topics ? worthReplaying(topics, save.cards, now, 3) : []
  const all = topics && tally([...new Set(topics.flatMap((t) => t.concepts))], save.cards)
  const last = save.exams?.at(-1)
  return (
    <main className="codex viva prog">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Tiến độ</h1>
      </header>
      {!topics || !all ? <p className="loading">Đang đếm thẻ nhớ…</p> : (
        <>
          <section className="viva-card">
            <p className="prog-sum"><span><b>{catalog.filter((l) => save.levels[l.id]?.learned || save.levels[l.id]?.wins).length}</b>/{catalog.length} màn đã học</span><span><b>{all.strong}</b>/{all.total} khái niệm nhớ khá</span>{last && <span><b>{last.score.toFixed(1).replace('.', ',')}</b> đề thi thử gần nhất</span>}</p>
            <Bar t={all} />
            <ul className="prog-legend">{LEGEND.map(([k, name]) => <li key={k}><i className={`prog-${k}`} />{name} <b>{all[k]}</b></li>)}</ul>
            {again.length > 0 && (
              <>
                <h2>Nên đánh lại</h2>
                {again.map((t) => {
                  const m = tally(t.concepts, save.cards)
                  return <button key={t.level} type="button" className="pair" onClick={() => onStudy(t.level)}><span>{title(t.level)}</span><small>{m.weak > 0 ? `${m.weak} khái niệm còn yếu` : 'Sắp quên, ôn lại là nhớ lâu'}</small></button>
                })}
              </>
            )}
          </section>
          <ol className="prog-list">
            {worlds.map((w) => {
              const mine = topics.filter((t) => t.world === w.id).sort((a, b) => a.level.localeCompare(b.level))
              const t = tally([...new Set(mine.flatMap((x) => x.concepts))], save.cards)
              const next = worthReplaying(mine, save.cards, now, 1)[0] ?? mine.find((x) => !save.levels[x.level]?.learned && !save.levels[x.level]?.wins)
              return (
                <li key={w.id} className="viva-card" style={{ '--a1': w.accent[0] } as React.CSSProperties}>
                  <h2>{w.topic}<small>{w.title}</small></h2>
                  <Bar t={t} />
                  <p className="viva-dim">{t.strong}/{t.total} nhớ khá{t.weak > 0 && `, ${t.weak} còn yếu`}</p>
                  {next ? <button type="button" className="ghost" onClick={() => onStudy(next.level)}>{save.levels[next.level]?.learned || save.levels[next.level]?.wins ? 'Ôn' : 'Học'}: {title(next.level)}</button> : <p className="prog-done">Chưa có gì cần ôn ở chủ đề này.</p>}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </main>
  )
}
