import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { play } from '../audio'
import type { Save } from '../save'
import { poster } from './art'
import { Icon, MiniStars, TopBar } from './bits'
import { accentStyle, doneIn, hueOf, isLearned, nextLevel, stopOf, stops, type Stop } from './journey'
import { useStore } from './store'

const places = import.meta.glob<string>('../arena/art/places/*-[012].webp', { eager: true, query: '?url', import: 'default' })
const place = (scene: string, depth: number) => places[`../arena/art/places/${scene}-${depth}.webp`]
const COLS = 5
const LAST = stops.length - 1

/** Chỗ đứng của từng màn trên đường đi, tính theo phần trăm: màn hình hẹp đi zíc zắc xuống, màn hình rộng đi hình rắn. */
function spots(n: number) {
  const cols = Math.min(COLS, n)
  const rows = Math.ceil(n / cols)
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols)
    const inRow = Math.min(cols, n - row * cols)
    const c = i % cols
    const col = row % 2 ? cols - 1 - c : c
    const wave = (c % 2 ? 7 : -7) / rows
    return { tall: { x: i % 2 ? 80 : 20, y: ((i + 0.5) / n) * 100 }, wide: { x: ((col + 0.5) / cols) * 100, y: ((row + 0.5) / rows) * 100 + (inRow > 1 ? wave : 0) } }
  })
}
type Pt = { x: number; y: number }
const tallLine = (a: Pt, b: Pt) => `M${a.x} ${a.y}C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`
const wideLine = (a: Pt, b: Pt) => {
  if (Math.abs(a.x - b.x) > 1) return `M${a.x} ${a.y}C${(a.x + b.x) / 2} ${a.y} ${(a.x + b.x) / 2} ${b.y} ${b.x} ${b.y}`
  const out = a.x > 50 ? 9 : -9
  return `M${a.x} ${a.y}C${a.x + out} ${a.y} ${b.x + out} ${b.y} ${b.x} ${b.y}`
}

function Page({ stop, save, next, onEnter }: { stop: Stop; save: Save; next: string | undefined; onEnter: (id: string) => void }) {
  const at = spots(stop.levels.length)
  const rows = Math.ceil(stop.levels.length / COLS)
  const done = doneIn(save, stop)
  return (
    <>
      <header className="page-head">
        <b className="page-no">{stop.no}</b>
        <span><h2>{stop.title}</h2><small>{stop.subtitle}</small></span>
        <em>{done}/{stop.levels.length}</em>
      </header>
      <ol className="trail" style={{ '--n': stop.levels.length, '--rows': rows } as React.CSSProperties}>
        {(['tall', 'wide'] as const).map((k) => (
          <li key={k} aria-hidden className={`trail-line trail-${k}`}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {at.slice(1).map((p, i) => <path key={i} className={isLearned(save, stop.levels[i]!.id) ? 'lit' : ''} d={(k === 'tall' ? tallLine : wideLine)(at[i]![k], p[k])} />)}
            </svg>
          </li>
        ))}
        {stop.levels.map((l, i) => {
          const r = save.levels[l.id]
          const p = at[i]!
          const learned = isLearned(save, l.id)
          return (
            <li key={l.id} className={`node ${i % 2 ? 'node-right' : ''} ${learned ? 'node-done' : ''} ${l.id === next ? 'node-next' : ''} ${i === stop.levels.length - 1 ? 'node-boss' : ''}`} style={{ '--ty': `${p.tall.y}%`, '--wx': `${p.wide.x}%`, '--wy': `${p.wide.y}%`, '--i': i } as React.CSSProperties}>
              <button type="button" data-level={stop.english ? undefined : l.id} data-listen={stop.english ? l.id : undefined} onClick={() => { play('swing'); onEnter(l.id) }}>
                <span className="node-art"><img src={poster(l.rig, stop.scene)} alt="" loading="lazy" decoding="async" />{r?.hard && <svg className="node-crown" viewBox="0 0 24 18" role="img" aria-label="Đã hạ ở chế độ Khó"><path d="M2 16L1 4L7 9L12 1L17 9L23 4L22 16Z" /></svg>}</span>
                <span className="node-text">
                  <small>{l.label}{l.id === next ? <em className="node-flag">{r?.chapter ? 'Đang học dở' : 'Học ở đây'}</em> : r?.chapter ? <em>Đang học dở</em> : r?.learned ? <em>Đã học</em> : null}</small>
                  <b>{l.title}</b>
                  <MiniStars n={r?.stars ?? 0} />
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </>
  )
}

interface Props { start: number; onAt: (index: number) => void; onEnter: (id: string) => void; onStreak: () => void; onShop: () => void }

/** Bản đồ: mỗi màn lớn một trang. Vuốt trang, kéo dãy chấm, bấm mũi tên hai bên hay dùng phím đều được. */
export function WorldMap({ start, onAt, onEnter, onStreak, onShop }: Props) {
  const { save } = useStore()
  const [at, setAt] = useState(start)
  const pager = useRef<HTMLOListElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const now = useRef(start)
  const next = nextLevel(save)?.id
  const nextAt = next ? stopOf(next) : -1

  /** Nút tròn chạy theo đúng chỗ đang cuộn. Ghi thẳng vào DOM, React chỉ vẽ lại khi sang trang khác. */
  const follow = useCallback(() => {
    const el = pager.current!
    const p = el.scrollLeft / Math.max(1, el.clientWidth)
    thumb.current!.style.transform = `translateX(${(p / LAST) * (track.current!.clientWidth - thumb.current!.offsetWidth)}px)`
    const i = Math.max(0, Math.min(LAST, Math.round(p)))
    if (i === now.current) return
    now.current = i
    play('tap')
    onAt(i)
    startTransition(() => setAt(i))
  }, [onAt])

  useLayoutEffect(() => {
    const el = pager.current!
    const place = () => { el.scrollLeft = now.current * el.clientWidth; follow() }
    place()
    const size = new ResizeObserver(place)
    size.observe(el)
    return () => size.disconnect()
  }, [follow])

  const go = useCallback((i: number, smooth = true) => {
    const el = pager.current!
    const to = Math.max(0, Math.min(LAST, i))
    const calm = document.documentElement.classList.contains('calm')
    // Nhảy xa thì cuộn qua chục trang chỉ tổ chóng mặt: đứng sát trang cần tới rồi mới lướt vào.
    if (smooth && !calm && Math.abs(to - now.current) > 2) el.scrollLeft = (to - Math.sign(to - now.current)) * el.clientWidth
    void el.scrollTo({ left: to * el.clientWidth, behavior: smooth && !calm ? 'smooth' : 'instant' })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(now.current + (e.key === 'ArrowRight' ? 1 : -1)) }
      if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); go(e.key === 'Home' ? 0 : LAST) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = track.current!
    const el = pager.current!
    const r = box.getBoundingClientRect()
    const half = thumb.current!.offsetWidth / 2
    const move = (x: number) => { el.scrollLeft = Math.max(0, Math.min(1, (x - r.left - half) / (r.width - half * 2))) * LAST * el.clientWidth }
    box.setPointerCapture(e.pointerId)
    // Đang kéo thì tắt hút trang, để cả bản đồ trôi theo ngón tay.
    el.classList.add('free')
    box.classList.add('held')
    move(e.clientX)
    const onMove = (m: PointerEvent) => move(m.clientX)
    const end = () => {
      box.removeEventListener('pointermove', onMove)
      box.classList.remove('held')
      // Chạm nhanh thì sự kiện cuộn chưa kịp tới: tính theo chỗ cuộn thật chứ không theo trang đang nhớ.
      const to = Math.round(el.scrollLeft / el.clientWidth) * el.clientWidth
      const settle = () => el.classList.remove('free')
      if (Math.abs(el.scrollLeft - to) < 1) return settle()
      el.addEventListener('scrollend', settle, { once: true })
      void el.scrollTo({ left: to, behavior: 'smooth' })
    }
    box.addEventListener('pointermove', onMove)
    box.addEventListener('lostpointercapture', end, { once: true })
  }

  const here = stops[at]!
  return (
    <main className="screen map" style={accentStyle(here.accent)}>
      <TopBar title="Bản đồ" onStreak={onStreak} onShop={onShop} />
      <nav className="scrub" aria-label="Chọn màn lớn">
        <button type="button" className="icon scrub-prev" aria-label="Màn lớn trước" disabled={at === 0} onClick={() => go(at - 1)}><Icon d="M15 5L8 12L15 19" /></button>
        <div ref={track} className="scrub-track" role="slider" tabIndex={0} aria-label="Màn lớn" aria-valuemin={1} aria-valuemax={stops.length} aria-valuenow={at + 1} aria-valuetext={`Màn ${here.no}: ${here.title}`} onPointerDown={drag}>
          {stops.map((s, i) => { const d = doneIn(save, s); return <i key={s.key} className={`${d === s.levels.length ? 'dot-full' : d > 0 ? 'dot-some' : ''} ${i === nextAt ? 'dot-next' : ''}`} style={accentStyle(s.accent)} /> })}
          <span ref={thumb} className="scrub-thumb">{here.no}</span>
        </div>
        <button type="button" className="icon scrub-next" aria-label="Màn lớn sau" disabled={at === LAST} onClick={() => go(at + 1)}><Icon d="M9 5L16 12L9 19" /></button>
      </nav>
      <ol ref={pager} className="pager" onScroll={follow}>
        {stops.map((s, i) => (
          <li key={s.key} className="page" id={`world-${s.key}`} style={accentStyle(s.accent, { '--hue': `${hueOf(s)}deg` } as React.CSSProperties)} inert={i !== at}>
            <div className="page-sky" aria-hidden>{Math.abs(i - at) <= 1 && [0, 1, 2].map((d) => <img key={d} className={`sky-${d}`} src={place(s.scene, d)} alt="" decoding="async" />)}</div>
            <div className="page-body">{Math.abs(i - at) <= 1 ? <Page stop={s} save={save} next={next} onEnter={onEnter} /> : <b className="page-ghost" aria-hidden>{s.no}</b>}</div>
          </li>
        ))}
      </ol>
    </main>
  )
}
