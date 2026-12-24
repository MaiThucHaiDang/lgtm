import { useState } from 'react'
import { catalog, worldById, worlds, type LevelEntry } from '../content'
import { play } from '../audio'
import type { Level } from '../content/schema'
import { ambushLevel } from '../engine/ambush'
import { CLIMB_MIN } from '../engine/climb'
import { Rng } from '../engine/rng'
import { ENGLISH, listenLevels } from '../content/english'
import { specCases } from '../content/specs'
import { trips } from '../content/trips'
import { Coin, Star, poster } from './art'
import logo from './art/logo-word.webp'
import { useStore } from './store'
import { Today, WantedBoard } from './Today'
import { TownMap } from './TownMap'

/** Mở đầu bằng ba màn dễ hình dung nhất, rồi đi lần lượt từng thế giới. */
const FIRST = ['13-05', '09-02', '11-02']
const sorted = catalog.toSorted((a, b) => a.id.localeCompare(b.id))
const PATH = [...FIRST, ...sorted.map((l) => l.id).filter((id) => !FIRST.includes(id))]
/** Sắp vấn đáp thì học phần server trước: đó là chỗ thầy hỏi nhiều nhất. */
const EXAM_WORLDS = ['w13', 'w09', 'w11', 'w14', 'w15', 'w16', 'w12', 'w10', 'w08']
const rank = (id: string) => { const i = EXAM_WORLDS.indexOf(`w${id.slice(0, 2)}`); return i < 0 ? EXAM_WORLDS.length : i }
const EXAM_PATH = [...FIRST, ...PATH.filter((id) => !FIRST.includes(id)).toSorted((a, b) => rank(a) - rank(b) || a.localeCompare(b))]

interface Props {
  onEnter: (id: string) => void
  onCodex: () => void
  onSettings: () => void
  onViva: (short: boolean) => void
  onShop: () => void
  onClimb: () => void
  onExam: () => void
  onCritique: () => void
  onTrip: () => void
  onProgress: () => void
  onAmbush: (level: Level) => void
  onFail: (e: Error) => void
}

export function Tower({ onEnter, onCodex, onSettings, onViva, onShop, onClimb, onExam, onCritique, onTrip, onProgress, onAmbush, onFail }: Props) {
  const { save, update } = useStore()
  const [now] = useState(() => Date.now())
  const path = save.path === 'exam' ? EXAM_PATH : PATH
  const next = path.find((id) => !save.levels[id]?.learned)
  const upcoming = catalog.find((l) => l.id === next)
  const learned = catalog.filter((l) => save.levels[l.id]?.learned).length
  const known = catalog.filter((l) => save.levels[l.id]?.learned || save.levels[l.id]?.wins)
  const due = Object.values(save.cards).filter((c) => c.due <= now).length
  const ambush = async (only?: string[]) => {
    play('swing')
    const from = only ? known.filter((l) => only.includes(l.id)) : known
    const level = ambushLevel(await Promise.all(from.map((l) => l.load())), save.cards, Date.now(), new Rng(Math.floor(Math.random() * 2 ** 31)))
    if (level) onAmbush(level)
  }
  const card = (entry: LevelEntry, big = false) => {
    const world = worldById(entry.world)
    const record = save.levels[entry.id]
    return (
      <button type="button" className={`floor ${big ? 'floor-big' : ''}`} data-level={big ? undefined : entry.id} style={{ '--a1': world.accent[0], '--a2': world.accent[1] } as React.CSSProperties} onClick={() => { play('swing'); onEnter(entry.id) }}>
        <img src={poster(entry.rig, world.scene)} alt="" loading="lazy" />
        <span className="floor-text">
          <small>{big && `${world.title} · `}{Number(entry.id.slice(0, 2))}.{Number(entry.id.slice(3))}</small>
          <b>{entry.title}</b>
          <span className="floor-foot">
            <span className="mini-stars" role="img" aria-label={`${record?.stars ?? 0} sao`}>{[0, 1, 2].map((i) => <Star key={i} on={i < (record?.stars ?? 0)} />)}</span>
            {record?.hard && <em className="mark-hard">Khó</em>}{record?.chapter ? <em>Đang học dở</em> : record?.learned ? <em>Đã học</em> : null}
          </span>
        </span>
      </button>
    )
  }
  return (
    <main className="tower">
      <header className="top">
        <h1 className="logo"><img src={logo} alt="LGTM" /></h1>
        <button type="button" className="purse purse-btn" aria-label={`Tiệm Tự Tin, bạn có ${save.coins} xu`} onClick={onShop}><Coin />{save.coins}<svg viewBox="0 0 24 24" aria-hidden><path d="M4 9L6 4H18L20 9M4 9V20H20V9M4 9A2.7 2.7 0 0 0 9.3 9A2.7 2.7 0 0 0 14.7 9A2.7 2.7 0 0 0 20 9M10 20V14H14V20" /></svg></button>
        <button type="button" className="icon" aria-label="Codex" onClick={onCodex}><svg viewBox="0 0 24 24"><path d="M5 4H16A3 3 0 0 1 19 7V20H8A3 3 0 0 1 5 17ZM5 17A3 3 0 0 1 8 14H19M9 8H15" /></svg></button>
        <button type="button" className="icon" aria-label="Thiết lập" onClick={onSettings}><svg viewBox="0 0 24 24"><path d="M4 7H14M18 7H20M4 17H6M10 17H20M16 4.5V9.5M8 14.5V19.5" /></svg></button>
      </header>
      <Today next={next} canAmbush={known.length > 0} onTask={(t) => (t === 'viva' ? onViva(true) : t === 'learn' ? (play('swing'), onEnter(next ?? '13-05')) : void ambush().catch(onFail))} />
      <TownMap now={now} onReview={(ids) => void ambush(ids).catch(onFail)} />
      {upcoming && (
        <section className="world world-next">
          <h2><span>{next === path[0] ? 'Bắt đầu ở đây' : 'Học tiếp ở đây'}</span><small>Đã học {learned}/{catalog.length} màn</small></h2>
          <div className="path" role="group" aria-label="Thứ tự học">{([['start', 'Đi từ đầu'], ['exam', 'Ôn vấn đáp trước']] as const).map(([k, name]) => <button key={k} type="button" aria-pressed={(save.path ?? 'start') === k} onClick={() => { play('pick', 2); update((v) => ({ ...v, path: k })) }}>{name}</button>)}</div>
          {card(upcoming, true)}
        </section>
      )}
      <section className="world tower-extra">
        <button type="button" onClick={() => onViva(false)}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21" /></svg><span><b>Phòng vấn đáp</b><small>Tự nói to, xem đáp án mẫu, tự chấm A tới D</small></span></button>
        <button type="button" disabled={known.length === 0} onClick={() => void ambush().catch(onFail)}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 12A8 8 0 1 1 7 18M4 19V14H9M12 8V12L15 14" /></svg><span><b>Phục kích đêm</b><small>{known.length === 0 ? 'Học xong một màn là mở' : due > 0 ? `${due} khái niệm sắp quên, ôn 5 phút` : 'Trộn câu các màn đã học'}</small></span></button>
        <button type="button" disabled={known.length < CLIMB_MIN} onClick={onClimb}><svg viewBox="0 0 24 24" aria-hidden><path d="M7 21V9L12 3L17 9V21M4 21H20M10 21V17H14V21M10 11H14M10 14H14" /></svg><span><b>Leo Tháp Đêm</b><small>{known.length < CLIMB_MIN ? `Học đủ ${CLIMB_MIN} màn thì mở (${known.length}/${CLIMB_MIN})` : save.climb?.best ? `Kỷ lục ${save.climb.best} tầng` : 'Boss nối boss, tim mang theo'}</small></span></button>
        <button type="button" onClick={onExam}><svg viewBox="0 0 24 24" aria-hidden><path d="M6 3H15L19 7V21H6ZM9 11H16M9 15H16M9 7H12" /></svg><span><b>Đề thi thử</b><small>{save.exams?.length ? `Lần gần nhất ${save.exams.at(-1)!.score.toFixed(1).replace('.', ',')} điểm` : '20 câu, 30 phút, nộp xong mới chấm'}</small></span></button>
        <button type="button" onClick={onCritique}><svg viewBox="0 0 24 24" aria-hidden><path d="M14 4L20 10M12 6L18 12M8.5 9.5L14.5 15.5M11 12.5L4 19.5M13 21H21" /></svg><span><b>Phòng Phản Biện</b><small>{Object.keys(save.critique ?? {}).length === 0 ? 'Đọc yêu cầu, tìm chỗ hở, viết lại' : `Đã xử ${Object.keys(save.critique!).length}/${specCases.length} đề`}</small></span></button>
        <button type="button" onClick={onTrip}><svg viewBox="0 0 24 24" aria-hidden><path d="M3 6H15V14H3ZM3 6L9 11L15 6M18 10H21M18 14H21M7 18H17M14 15L17 18L14 21" /></svg><span><b>Đường Thư</b><small>{Object.keys(save.trips ?? {}).length === 0 ? 'Từ nút bấm tới database rồi về' : `Đã đi ${Object.keys(save.trips!).length}/${trips.length} chuyến`}</small></span></button>
        <button type="button" onClick={onProgress}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 20H20M7 20V13M12 20V5M17 20V9" /></svg><span><b>Tiến độ</b><small>Thuộc bao nhiêu, yếu chỗ nào, ôn gì tiếp</small></span></button>
        <button type="button" onClick={onShop}><svg viewBox="0 0 24 24" aria-hidden><path d="M4 9L6 4H18L20 9M4 9V20H20V9M4 9A2.7 2.7 0 0 0 9.3 9A2.7 2.7 0 0 0 14.7 9A2.7 2.7 0 0 0 20 9M10 20V14H14V20" /></svg><span><b>Tiệm Tự Tin</b><small>Áo mới, đồ dùng, di vật</small></span></button>
      </section>
      <WantedBoard onEnter={onEnter} />
      {worlds.map((w) => {
        const levels = sorted.filter((l) => l.world === w.id)
        return levels.length === 0 ? null : (
          <section className="world" id={`world-${w.id}`} key={w.id} style={{ '--a1': w.accent[0], '--a2': w.accent[1] } as React.CSSProperties}>
            <h2><span>{w.title}</span><small>{w.subtitle}</small></h2>
            <ol className="floors">{levels.map((l) => <li key={l.id}>{card(l)}</li>)}</ol>
          </section>
        )
      })}
      <section className="world" style={{ '--a1': ENGLISH.accent[0], '--a2': ENGLISH.accent[1] } as React.CSSProperties}>
        <h2><span>{ENGLISH.title}</span><small>{ENGLISH.subtitle}</small></h2>
        <ol className="floors">
          {listenLevels.map((l) => (
            <li key={l.id}>
              <button type="button" className="floor" data-listen={l.id} onClick={() => { play('swing'); onEnter(l.id) }}>
                <img src={poster(l.rig, ENGLISH.scene)} alt="" loading="lazy" />
                <span className="floor-text"><small>Nghe và gõ · {Number(l.id.slice(3))}</small><b>{l.title}</b>
                  <span className="floor-foot"><span className="mini-stars" role="img" aria-label={`${save.levels[l.id]?.stars ?? 0} sao`}>{[0, 1, 2].map((i) => <Star key={i} on={i < (save.levels[l.id]?.stars ?? 0)} />)}</span></span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </main>
  )
}
