import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { play } from '../audio'
import { cabinets, hang, TIER_NAMES, waiting, type Cabinet, type Medal, type MedalTier } from '../save/medals'
import { Icon } from './bits'
import { accentStyle } from './journey'
import { MedalPic } from './Medal'
import { isCalm, useStore } from './store'
import { useBack } from './useBack'

const GOLD = ['#ffc857', '#b98cff'] as const
/** Treo cả khay thì chỉ mấy chiếc đầu bay từng chiếc, còn lại lên cùng lúc cho khỏi chờ. */
const ONE_BY_ONE = 5

/** Đợi trang cuộn xong: chỗ treo đứng yên vài khung hình liền. */
const settled = (el: Element) => new Promise<void>((done) => {
  const start = performance.now()
  let last = NaN
  let still = 0
  const look = () => {
    const y = el.getBoundingClientRect().top
    still = Math.abs(y - last) < 0.5 ? still + 1 : 0
    last = y
    if (still >= 4 || performance.now() - start > 1100) done()
    else requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
})

/** Phòng Huy Chương: chưa có thì ô đen thui, có rồi thì tự tay treo vào ô trống và ô đó sáng đèn. */
export function Hall({ onBack, onEnter }: { onBack: () => void; onEnter: (level: string) => void }) {
  const { save, update } = useStore()
  const list = useMemo(() => cabinets(save), [save])
  const all = list.flatMap((c) => c.medals)
  const tray = waiting(all)
  const [open, setOpen] = useState<string | null>(null)
  const [lit, setLit] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const room = useRef<HTMLElement>(null)
  const top = useRef<HTMLSpanElement>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const put = useCallback((ms: readonly Medal[]) => {
    update((s) => hang(s, ms))
    setLit((l) => new Set([...l, ...ms.map((m) => m.id)]))
  }, [update])

  const fly = async (m: Medal, quick: boolean) => {
    // Chiếc trước vừa treo xong: đợi khay đổi sang chiếc này rồi mới đo chỗ.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const slot = room.current?.querySelector(`[data-medal="${m.id}"]`)
    const from = top.current?.firstElementChild
    if (slot && from && !isCalm(save.settings)) {
      slot.scrollIntoView({ block: 'center', behavior: quick ? 'instant' : 'smooth' })
      await settled(slot)
      if (!alive.current) return
      const a = from.getBoundingClientRect()
      const b = slot.querySelector('.medal')!.getBoundingClientRect()
      const ghost = from.cloneNode(true) as HTMLElement
      ghost.classList.add('medal-fly')
      Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px` })
      document.body.append(ghost)
      play('swing')
      const go = `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / (a.width || b.width)})`
      const mid = `translate(${(b.left - a.left) * 0.55}px, ${(b.top - a.top) * 0.62 - 40}px) scale(${(b.width / a.width) * 1.5}) rotate(-14deg)`
      await ghost.animate([{ transform: 'none' }, { transform: mid, offset: 0.55, easing: 'ease-in' }, { transform: go }], { duration: quick ? 360 : 620, easing: 'ease-out' }).finished.catch(() => {})
      ghost.remove()
      if (!alive.current) return
    } else slot?.scrollIntoView({ block: 'center' })
    put([m])
    play('stamp')
    play('star', m.tier)
  }
  const hangUp = async (ms: readonly Medal[]) => {
    if (busy) return
    setBusy(true)
    for (const m of ms.slice(0, ONE_BY_ONE)) {
      if (!alive.current) return
      await fly(m, ms.length > 1)
    }
    if (!alive.current) return
    if (ms.length > ONE_BY_ONE) { put(ms.slice(ONE_BY_ONE)); play('win') }
    setBusy(false)
  }

  const count = (t: number) => all.filter((m) => m.hung === t).length
  const shown = all.find((m) => m.id === open)
  const first = tray[0]
  useBack(shown ? () => setOpen(null) : null)
  return (
    <main className={`codex hall ${first ? 'hall-tray' : ''}`} ref={room}>
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><Icon d="M15 5L8 12L15 19" /></button>
        <h1>Phòng Huy Chương</h1>
        <span className="hall-count"><b>{all.filter((m) => m.hung).length}</b>/{all.length}</span>
      </header>
      <ul className="hall-sum">{([4, 3, 2, 1] as const).map((t) => <li key={t}><i className={`dot-${t}`} aria-hidden /><b>{count(t)}</b><small>{TIER_NAMES[t]}</small></li>)}</ul>
      {list.map((c) => <Case key={c.key} cabinet={c} lit={lit} onOpen={(id) => { play('tap'); setOpen(id) }} />)}
      {first && (
        <aside className="tray" aria-label="Khay huy chương mới">
          <span ref={top} key={first.id} className="tray-medal"><MedalPic medal={first} /></span>
          <span className="tray-text"><small>{tray.length > 1 ? `${tray.length} huy chương đang chờ` : 'Huy chương mới'}</small><b>{first.name}</b><small>{TIER_NAMES[first.tier]}</small></span>
          <span className="tray-go">
            <button type="button" className="go" disabled={busy} onClick={() => void hangUp([first])}>Treo lên</button>
            {tray.length > 1 && <button type="button" className="link" disabled={busy} onClick={() => void hangUp(tray)}>Treo hết</button>}
          </span>
        </aside>
      )}
      {shown && <MedalSheet medal={shown} onClose={() => setOpen(null)} onEnter={onEnter} />}
    </main>
  )
}

function Case({ cabinet: c, lit, onOpen }: { cabinet: Cabinet; lit: ReadonlySet<string>; onOpen: (id: string) => void }) {
  const have = c.medals.filter((m) => m.hung).length
  return (
    <section className={`case ${have === c.medals.length ? 'case-full' : ''}`} style={accentStyle(c.stop ? c.stop.accent : [...GOLD])}>
      <h2>{c.no > 0 && <b>{c.no}</b>}<span>{c.title}</span><em>{have}/{c.medals.length}</em></h2>
      <ol>
        {c.medals.map((m) => (
          <li key={m.id}>
            <button type="button" data-medal={m.id} className={`peg ${m.hung ? 'peg-on' : ''} ${lit.has(m.id) ? 'peg-new' : ''}`} aria-label={`${m.name}: ${m.hung ? `huy chương ${TIER_NAMES[m.hung]}` : 'chưa có'}`} onClick={() => onOpen(m.id)}>
              <span className="peg-hole"><MedalPic medal={m} tier={m.hung} /></span>
              <small>{m.name}</small>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

const BOSS_STEPS = ['Hạ boss này', 'Thắng với 2 sao', 'Thắng với 3 sao', 'Hạ ở chế độ Khó']

/** Cầm huy chương lên xem: kéo ngón tay thì nghiêng theo, kèm từng bậc cần làm gì. */
function MedalSheet({ medal: m, onClose, onEnter }: { medal: Medal; onClose: () => void; onEnter: (level: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const tilt = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect()
    const clamp = (n: number) => Math.max(-1, Math.min(1, n))
    box.current!.style.setProperty('--rx', String(clamp((e.clientX - r.left) / r.width * 2 - 1)))
    box.current!.style.setProperty('--ry', String(clamp((e.clientY - r.top) / r.height * 2 - 1)))
    box.current!.dataset['held'] = ''
  }
  const rest = () => { delete box.current!.dataset['held'] }
  const steps = m.feat ? m.feat.goals.map((g) => m.feat!.need(g)) : m.level!.startsWith('en-') ? BOSS_STEPS.slice(0, 3) : BOSS_STEPS
  const goal = m.feat?.goals.find((g) => m.have! < g)
  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet medal-sheet" role="dialog" aria-label={m.name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-body">
          <div className={`medal-stage medal-stage-${m.hung}`} ref={box} onPointerMove={tilt} onPointerDown={tilt} onPointerUp={rest} onPointerLeave={rest}><MedalPic medal={m} tier={m.hung} /></div>
          <h2>{m.name}</h2>
          <p>{m.hung === 0 && m.tier > 0 ? 'Đang nằm trong khay, treo lên cho sáng nha!' : m.feat ? m.feat.say : m.hung ? `Boss màn ${m.label}, nay nằm gọn trên tường nhà bạn.` : `Hạ boss màn ${m.label} thì ô này sáng đèn.`}</p>
          {m.at > 0 && m.hung > 0 && <p className="medal-date">Được ngày {new Date(m.at).toLocaleDateString('vi-VN')}</p>}
          <ol className="medal-steps">{steps.map((text, i) => <li key={text} className={m.tier > i ? 'on' : ''}><i className={`dot-${(i + 1) as MedalTier}`} aria-hidden /><span><b>{TIER_NAMES[i + 1]}</b>{text}</span>{m.tier > i && <Icon d="M5 12L10 17L19 7" />}</li>)}</ol>
          {goal !== undefined && <div className="medal-far"><span className="quest-bar"><i style={{ transform: `scaleX(${m.have! / goal})` }} /></span><small>{m.have!.toLocaleString('vi-VN')}/{goal.toLocaleString('vi-VN')}</small></div>}
        </div>
        <footer>
          <button type="button" className={m.level ? 'ghost' : 'go'} onClick={() => { play('tap'); onClose() }}>Đóng</button>
          {m.level && <button type="button" className="go" onClick={() => { play('swing'); onEnter(m.level!) }}>{m.hung ? 'Đánh lại' : 'Đi đánh'}</button>}
        </footer>
      </div>
    </div>
  )
}
