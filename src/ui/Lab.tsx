import { useEffect, useRef, useState } from 'react'
import { catalog, worldById } from '../content'
import basics from '../content/basics'
import type { Level } from '../content/schema'
import { judge, solution, type Answer } from '../engine/judges'
import { present } from '../engine/picker'
import { Rng } from '../engine/rng'
import { words } from '../engine/reading'
import { Briefing } from './Briefing'
import { Friends } from './Friends'
import { Scene } from './Scene'
import { Story } from './Story'
import { QuestionPanel, Verdict, isTall } from './QuestionPanel'
import { useRoom } from './useRoom'

/** `#lab/13-05/13-05-p1a/wrong`: vẽ một câu trong đúng khung bảng, chưa trả lời, trả lời đúng hoặc sai. `#lab/13-05/brief`: thẻ hướng dẫn. */
export function Lab() {
  const [hash, setHash] = useState(location.hash)
  const [levels, setLevels] = useState<Level[]>([])
  useEffect(() => {
    const on = () => setHash(location.hash)
    window.addEventListener('hashchange', on)
    void Promise.all(catalog.map((c) => c.load())).then(setLevels)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const [, levelId, questionId, mode = 'ask'] = hash.split('/')
  const body = useRef<HTMLDivElement>(null)
  useRoom(body, levels.length ? hash : null)
  const level = levels.find((l) => l.id === levelId)
  if (!level) return <p>…</p>
  const world = worldById(level.world)
  const style = { '--a1': world.accent[0], '--a2': world.accent[1] } as React.CSSProperties
  if (questionId === 'brief') return <main className="battle"><section className="arena" /><section className="panel"><Briefing level={level} world={world.scene} onDone={() => {}} /></section></main>
  // #lab/13-05/story/<chương>: truyện tranh; chương 0 là chương vỡ lòng.
  const chapters = [basics, ...level.school]
  if (questionId === 'story') return <main className="battle battle-briefing" key={hash} style={style}><section className="arena" /><section className="panel"><Story world={world.scene} chapter={chapters[Number(mode)]!} number={Number(mode) + 1} count={chapters.length} replay={false} onDone={() => {}} /></section></main>
  // #lab/13-05/tranh: mọi bức tranh của màn trên một tờ, để soi chỗ chồng chữ.
  if (questionId === 'tranh') {
    const pics = [
      ...level.school.flatMap((c, i) => c.scenes.map((x, j) => ({ id: `truyện ${i + 1}.${j + 1}`, pic: x.pic }))),
      ...[...level.school.flatMap((c) => c.questions), ...level.minions, ...level.phases.flatMap((p) => p.pool)].flatMap((x) => ('pic' in x && x.pic ? [{ id: x.id, pic: x.pic }] : [])),
    ]
    return <main className="lab-pics">{pics.map((x) => <figure key={x.id}><Scene pic={x.pic} /><figcaption>{x.id}</figcaption></figure>)}</main>
  }
  const q = [...level.minions, ...level.phases.flatMap((p) => p.pool), ...chapters.flatMap((c) => c.questions)].find((x) => x.id === questionId)
  if (!q) return <p>không có câu này</p>
  const shown = present(q, new Rng(3))
  const wrong: Answer =
    q.kind === 'parry' || q.kind === 'trace' ? { kind: q.kind, choice: q.options.find((o) => o !== q.answer)! }
    : q.kind === 'spot' ? { kind: 'spot', line: Number(Object.keys(q.whyWrong)[0]) }
    : q.kind === 'forge' ? { kind: 'forge', tokens: q.tokens.toReversed().slice(0, q.accepts[0]!.length) }
    : q.kind === 'order' ? { kind: 'order', ids: shown.items }
    : { kind: 'oral', what: q.parts.what.no[0]!, why: q.parts.why.ok, test: q.parts.test.ok }
  const answer = mode === 'right' ? solution(q) : wrong
  const resolution = mode === 'ask' ? null : { ...judge(q, answer), answer, timedOut: false, crit: false, damage: 10, auto: null, autoTotal: words(q.explain) }
  return (
    <main className={`battle ${isTall(q) ? 'battle-tall' : ''} ${chapters.some((c) => c.questions.includes(q)) ? 'battle-learn' : q.pic ? 'battle-pic' : ''}`} key={hash} data-scene={world.scene} style={style}>
      <section className="arena" />
      <section className="panel fight">
        <span className="meter meter-time"><i /></span>
        <header className="panel-head"><span className="kind">Thử</span><span className="od-meter"><i /></span><button type="button" className="hint-btn">Gợi ý</button></header>
        {mode === 'ask' && !hash.endsWith('/tron') && <div className="bag"><button type="button">Linter</button><button type="button">Cà phê</button></div>}
        <div className="panel-body" ref={body}>
          <QuestionPanel shown={shown} resolution={resolution} onAnswer={() => {}} friends={mode === 'ask' ? <Friends scene={world.scene} mood="calm" /> : null} />
          {resolution && <Verdict shown={shown} resolution={resolution} onNext={() => {}} friends={<Friends scene={world.scene} mood={mode === 'right' ? 'happy' : 'oops'} />} />}
        </div>
      </section>
    </main>
  )
}
