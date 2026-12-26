import { useState } from 'react'
import { play } from '../audio'
import { catalog } from '../content'
import type { Go } from '../engine/quests'
import { chests, current, isDone } from '../engine/quests'
import { rankStars, tierOf } from '../engine/rank'
import { bonusOf } from '../content/shop'
import { pullIn } from '../engine/srs'
import { daysLeft } from '../save/calendar'
import { allMedals, waiting } from '../save/medals'
import { Account } from './Account'
import { poster } from './art'
import { Badge } from './Badge'
import logo from './art/logo-word.webp'
import { Icon, Ring, TopBar } from './bits'
import { accentStyle, doneIn, frontThree, knownLevels, nextLevel, stopOf, stops, type Stop } from './journey'
import { Disc } from './Medal'
import { NameTag } from './NameTag'
import { QuestRow, stepsDone, useBoard } from './Quests'
import { useStore } from './store'
import { TownMap } from './TownMap'

interface Props {
  onEnter: (id: string) => void
  onStop: (index: number) => void
  onQuests: () => void
  onGo: (go: Go) => void
  onReview: (levels: string[]) => void
  onStreak: () => void
  onShop: () => void
  onRank: () => void
  onMedals: () => void
  onSettings: () => void
}

/** Màn lớn: một băng ngang có số thật to, boss ló ra bên phải. */
function BigStop({ stop, here, done, onOpen }: { stop: Stop; here: boolean; done: number; onOpen: () => void }) {
  return (
    <button type="button" className={`stop ${here ? 'stop-here' : ''}`} data-stop={stop.no} style={accentStyle(stop.accent)} onClick={onOpen}>
      <img src={poster(stop.levels.at(-1)!.rig, stop.scene)} alt="" />
      <b className="stop-no">{stop.no}</b>
      <span className="stop-text"><b>{stop.title}</b><small>{stop.subtitle}</small><span className="stop-bar"><i style={{ transform: `scaleX(${done / stop.levels.length})` }} /></span></span>
      <span className="stop-count">{done}/{stop.levels.length}</span>
    </button>
  )
}

/** Nợ ôn từ chừng này khái niệm thì nhắc ôn trước khi học màn mới. */
const OWED = 10

export function Home({ onEnter, onStop, onQuests, onGo, onReview, onStreak, onShop, onRank, onMedals, onSettings }: Props) {
  const { save, update } = useStore()
  const [now] = useState(() => new Date())
  const [picking, setPicking] = useState(false)
  const b = useBoard()
  const next = nextLevel(save)
  const at = next && stops[stopOf(next.id)]!
  const left = daysLeft(save.examDate, now)
  const owed = knownLevels(save).length > 0 ? Object.values(save.cards).filter((c) => c.due <= now.getTime()).length : 0
  const steps = stepsDone(b.dayLines, b.dayTally)
  const box = chests('day', b.day, steps.total).find((c) => steps.done < c.need)
  const todo = b.dayLines.find((l) => !isDone(current(l, b.dayTally), b.dayTally))
  const tier = tierOf(rankStars(save.wallet))
  const medals = allMedals(save).filter((m) => m.tier > 0).toSorted((a, b) => b.tier - a.tier || b.at - a.at)
  const label = next && at!.levels.find((l) => l.id === next.id)!.label
  return (
    <main className="screen home">
      <TopBar title={<img src={logo} alt="LGTM" />} onStreak={onStreak} onShop={onShop}>
        <button type="button" className="icon" aria-label="Thiết lập" onClick={onSettings}><Icon d="M4 7H14M18 7H20M4 17H6M10 17H20M16 4.5V9.5M8 14.5V19.5" /></button>
      </TopBar>

      <section className="me" style={{ '--c': tier.color } as React.CSSProperties} aria-label="Thẻ người chơi">
        <button type="button" className="me-badge" aria-label={`Hạng ${tier.name}, mở Xếp hạng`} onClick={onRank}><Badge tier={tier} size={58} /></button>
        <div><NameTag /><small>{tier.name}</small></div>
        <button type="button" className="me-medals" aria-label={`Có ${medals.length} huy chương, mở Phòng Huy Chương`} onClick={onMedals}><Disc art={medals[0]?.art ?? 'feat-perfect'} tier={medals[0]?.tier ?? 0} /><b>{medals.length}</b>{waiting(medals).length > 0 && <i />}</button>
      </section>

      <Account slim />

      {owed >= OWED && (
        <button type="button" className="owed" onClick={() => onReview([])}>
          <Icon d="M4 12A8 8 0 1 1 7 18M4 19V14H9M12 8V12L15 14" />
          <span><b>{owed} khái niệm sắp quên</b><small>{left !== null && left > 0 && left <= 3 ? 'Sắp thi rồi, giờ ôn lời hơn học mới' : 'Đánh một trận Phục kích trước khi học thêm'}</small></span>
          <Icon d="M9 5L16 12L9 19" />
        </button>
      )}
      {next && (
        <section className="hero-card" style={accentStyle(at!.accent)}>
          <button type="button" className="hero-go" data-next={next.id} onClick={() => { play('swing'); onEnter(next.id) }}>
            <img className="hero-far" src={poster(next.rig, at!.scene)} alt="" />
            <img src={poster(next.rig, at!.scene)} alt="" />
            <span className="hero-text">
              <small>{save.levels[next.id]?.chapter ? 'Đang học dở' : knownLevels(save).length === 0 ? 'Bắt đầu ở đây' : 'Học tiếp'} · Màn {label}</small>
              <b>{next.title}</b>
              <span className="hero-cta"><Icon d="M8 5L19 12L8 19Z" />Vào màn</span>
            </span>
          </button>
          <div className="path" role="group" aria-label="Thứ tự học">{([['start', 'Đi từ đầu'], ['exam', 'Ôn vấn đáp trước']] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={(save.path ?? 'start') === k} onClick={() => { play('pick', 2); update((v) => ({ ...v, path: k })) }}>{name}</button>)}</div>
        </section>
      )}

      <section className="home-stops" aria-label="Các màn lớn">
        <h2>Các màn<button type="button" className="link" onClick={() => { play('tap'); onStop(at ? stopOf(next!.id) : 0) }}>Xem cả {stops.length}</button></h2>
        <ol>{frontThree(save).map((s) => <li key={s.key}><BigStop stop={s} here={s === at} done={doneIn(save, s)} onOpen={() => { play('swing'); onStop(s.no - 1) }} /></li>)}</ol>
      </section>

      <section className="home-quests" aria-label="Nhiệm vụ hôm nay">
        <button type="button" className="home-quests-top" onClick={() => { play('tap'); onQuests() }}>
          <Ring value={steps.total ? steps.done / steps.total : 0}>{steps.done}</Ring>
          <span><b>{todo ? 'Nhiệm vụ hôm nay' : 'Hôm nay xong hết rồi!'}</b><small>{todo ? box ? `Còn ${box.need - steps.done} bậc nữa là mở ${box.label}` : `Xong ${steps.done}/${steps.total} bậc` : 'Còn nhiệm vụ tuần đó, vào xem nha'}</small></span>
          <Icon d="M9 5L16 12L9 19" />
        </button>
        {todo && <QuestRow line={todo} tally={b.dayTally} bonus={bonusOf(save.worn)} onGo={onGo} />}
      </section>

      <section className="home-exam">
        <button type="button" onClick={() => { play('tap'); setPicking(!picking) }}><Icon d="M5 6H19V20H5ZM5 10H19M9 4V7M15 4V7" />{left === null ? 'Đặt ngày thi để đếm ngược' : left === 0 ? <b>Thi hôm nay, bình tĩnh nha!</b> : <span>Còn <b>{left}</b> ngày tới ngày thi</span>}<small>Đã học {knownLevels(save).length}/{catalog.length} màn</small></button>
        {picking && (
          <label>Ngày thi hoặc vấn đáp
            <input type="date" value={save.examDate ?? ''} onChange={(e) => { const v = e.target.value; update((s) => ({ ...s, cards: pullIn(s.cards, Date.now(), daysLeft(v || undefined, new Date())), examDate: v || undefined, path: s.path ?? 'exam' })) }} />
          </label>
        )}
      </section>

      <TownMap now={now.getTime()} onReview={onReview} onVisit={(w) => { play('tap'); onStop(stops.findIndex((s) => s.key === w)) }} />
    </main>
  )
}
