import { LISTEN_COINS } from '../engine/economy'
import { useCallback, useEffect, useRef, useState } from 'react'
import { mountArena, type Arena } from '../arena'
import { buzz, isSfx, play, playMusic, say, setIntensity, warmVoices } from '../audio'
import { ENGLISH, lineById, type Line, type ListenLevel } from '../content/english'
import type { Level } from '../content/schema'
import { lookOf } from '../content/shop'
import { dictationStars, EARS, startDictation, stepDictation, worstPairs, type Dictation, type DictationEvent, type DictationFx } from '../engine/dictation'
import { emptyRecord } from '../save'
import { Coin, Heart, Star, TuTin } from './art'
import { MenuButton } from './Hud'
import { Meter } from './Meter'
import { SettingsPanel } from './Settings'
import { isCalm, useStore } from './store'
import './listen.css'

type Speech = Awaited<ReturnType<NonNullable<typeof say>>>
const SPEAKER = 'M4 9V15H8L13 20V4L8 9ZM16.5 8.5A5 5 0 0 1 16.5 15.5M19 6A9 9 0 0 1 19 18'
const ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

/** Cả câu tiếng Anh, chỗ trống đã điền. */
const full = (l: Line) => (l.ask ?? l.show).replace('…', l.show)

/** Phát tiếng, và luôn cắt câu cũ trước khi đọc câu mới. */
function useVoice() {
  const now = useRef<Speech | null>(null)
  const turn = useRef(0)
  const stop = useCallback(() => {
    turn.current++
    now.current?.stop()
    now.current = null
  }, [])
  const speak = useCallback(async (clips: string[], o?: Parameters<typeof say>[1]) => {
    stop()
    const mine = turn.current
    const s = await say(clips, o)?.catch(() => null)
    if (!s) return
    if (mine !== turn.current) return s.stop()
    now.current = s
    await s.done
  }, [stop])
  useEffect(() => stop, [stop])
  return { speak, stop }
}

function Lesson({ level, onDone, speak }: { level: ListenLevel; onDone: () => void; speak: ReturnType<typeof useVoice>['speak'] }) {
  const [page, setPage] = useState(0)
  const [heard, setHeard] = useState('')
  const pair = level.pairs[page]!
  const last = page === level.pairs.length - 1
  // Một nút thì chỉ ghi «Nghe» để khỏi lộ đáp án; tên quá dài thì ghi số thứ tự.
  const label = (id: string, i: number) => {
    const show = lineById.get(id)?.show ?? (id.length === 1 ? id.toUpperCase() : id)
    return pair.hear.length === 1 ? 'Nghe' : show.length > 11 ? `${i + 1}` : show
  }
  const [spoken, setSpoken] = useState<Line>()
  return (
    <div className="story listen-lesson">
      <Waves on={heard !== ''} />
      <header><span className="story-title"><small>Luyện tai {page + 1}/{level.pairs.length}</small><b>{pair.title}</b></span><button type="button" className="link" onClick={onDone}>Đánh luôn</button></header>
      <div className="story-page" key={page}>
        <p className="story-tip">Chạm từng nút, nghe đi nghe lại. Mỗi lần là một giọng khác.</p>
        <div className="hear-row">
          {pair.hear.map((id, i) => (
            <button key={id + i} type="button" className={`hear ${heard === id + i ? 'hear-on' : ''} ${label(id, i).length > 5 ? 'hear-long' : ''}`} onClick={() => { setHeard(id + i); setSpoken(lineById.get(id)); void speak([id]).then(() => setHeard((h) => (h === id + i ? '' : h))) }}>
              <svg viewBox="0 0 24 24" aria-hidden><path d={SPEAKER} /></svg><b>{label(id, i)}</b>
            </button>
          ))}
        </div>
        {spoken?.ask && <p className="hear-line" key={spoken.id}><b lang="en">{full(spoken)}</b><span>{spoken.vi}</span></p>}
        <p className="story-text">{pair.tip}</p>
        <div className="listen-tutin"><TuTin mood="happy" size={72} /><q>{last ? 'Tai thính rồi đó. Vào trận!' : 'Nghe chưa ra thì bấm lại, không ai đếm đâu.'}</q></div>
      </div>
      <footer>
        <button type="button" className="ghost" disabled={page === 0} onClick={() => { play('tap'); setSpoken(undefined); setPage(page - 1) }}>Lùi</button>
        <ol className="dots">{level.pairs.map((_, i) => <li key={i} className={i <= page ? 'on' : ''} />)}</ol>
        <button type="button" className="go" onClick={() => { play('tap'); if (last) onDone(); else { setSpoken(undefined); setPage(page + 1) } }}>{last ? 'Vào trận!' : 'Tiếp'}</button>
      </footer>
    </div>
  )
}

/** Các ô chữ: gõ tới đâu hiện tới đó, dấu câu và khoảng trắng tự có sẵn. */
function Slots({ s, wrong }: { s: Dictation; wrong: string }) {
  let k = -1
  return (
    <p className="slots" aria-label="Chỗ đang gõ">
      {s.prompt.show.split(' ').map((word, w) => (
        <span className="slot-word" key={w} style={{ '--n': word.length } as React.CSSProperties}>
          {[...word].map((ch, i) => {
            if (!/[a-zA-Z0-9]/.test(ch)) return <i key={i}>{ch}</i>
            k++
            const state = k < s.at ? (s.given.includes(k) ? 'given' : 'done') : k === s.at && s.status !== 'solved' ? 'now' : 'wait'
            return <b key={i} className={`slot-${state} ${state === 'now' && wrong ? 'slot-bad' : ''}`}>{k < s.at ? ch : state === 'now' && wrong ? wrong : ''}</b>
          })}
        </span>
      ))}
    </p>
  )
}

/** Sóng âm sau lưng bảng: nhảy khi đang đọc, lặng khi chờ gõ. */
const Waves = ({ on }: { on: boolean }) => <div className={`waves ${on ? 'waves-on' : ''}`} aria-hidden>{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ '--h': 0.25 + 0.75 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)), animationDelay: `${(i * 137) % 700}ms` } as React.CSSProperties} />)}</div>

/** Câu có chỗ trống, kiểu điền từ của bài thi nghe. */
function Ask({ text, show, solved }: { text: string; show: string; solved: boolean }) {
  const [before, after] = text.split('…')
  return <p className={`ask ${solved ? 'ask-full' : ''}`} lang="en">{before}<mark>{solved ? show : <span aria-label="chỗ trống">…</span>}</mark>{after}</p>
}

export function Listen({ level, onLeave, onRetry }: { level: ListenLevel; onLeave: () => void; onRetry: () => void }) {
  const { save, gain } = useStore()
  const [setup] = useState(() => ({ record: save.levels[level.id] ?? emptyRecord(), settings: save.settings, worn: save.worn, seed: Math.floor(Math.random() * 2 ** 31) }))
  const [scene, setScene] = useState<'loading' | 'intro' | 'lesson' | 'fight' | 'done'>('loading')
  const [paused, setPaused] = useState(false)
  const [s, setS] = useState(() => startDictation(level, setup.seed, setup.settings.untimed))
  const [wrong, setWrong] = useState('')
  const [coins, setCoins] = useState(0)
  const live = useRef(s)
  const host = useRef<HTMLDivElement>(null)
  const arena = useRef<Arena | null>(null)
  const { speak, stop } = useVoice()
  const line = useRef(0)
  const sendRef = useRef<(e: DictationEvent) => void>(() => {})

  const onFx = useCallback((fx: DictationFx, d: Dictation) => {
    const a = arena.current?.scene
    a?.setCombo(d.combo)
    switch (fx.type) {
      case 'say': {
        const round = d.level.rounds[d.round]!
        const mine = ++line.current
        setWrong('')
        // Cùng một câu thì cùng một người đọc, kể cả khi nghe lại.
        const seed = ((d.rng >>> 0) % 9973) / 9973
        void speak(d.prompt.clips, { gap: round.gap, slow: fx.slow, noise: round.noise, seed }).then(() => mine === line.current && sendRef.current({ type: 'heard' }))
        break
      }
      case 'hit':
        setWrong('')
        a?.throwChar(fx.char, fx.damage > 1)
        play('key', Math.min(12, fx.combo))
        break
      case 'back':
        setWrong(fx.char)
        a?.returnChar(fx.char)
        buzz([40, 30, 60], save.settings.vibrate)
        break
      case 'given':
        setWrong('')
        break
      case 'late':
        a?.returnChar('⏰')
        break
      case 'round-clear':
        if (d.status !== 'won') a?.nextRound(fx.index)
        break
      case 'won': {
        stop()
        const { got } = gain({ tally: { listen: 1, keys: d.right }, pays: [{ key: `win:${level.id}`, amount: LISTEN_COINS + dictationStars(d) * 15, label: 'Hạ boss lần đầu' }], change: (v) => {
          const record = v.levels[level.id] ?? emptyRecord()
          return { ...v, levels: { ...v.levels, [level.id]: { ...record, learned: 1, stars: Math.max(record.stars, dictationStars(d)), wins: record.wins + 1, lossStreak: 0, bestCombo: Math.max(record.bestCombo, d.maxCombo), seconds: record.seconds + Math.round(d.elapsed) } } }
        } })
        setCoins(got.reduce((n, g) => n + g.coins, 0))
        void a?.playVictory(level.victory.length > 34 ? 'GOOD LISTENER!' : level.victory).then(() => { play('win'); setScene('done') })
        break
      }
      case 'lost':
        stop()
        // Thua vẫn là đã học: chữ gõ đúng vẫn được đếm cho nhiệm vụ và chuỗi ngày.
        if (d.right > 0) gain({ tally: { keys: d.right } })
        play('lose')
        a?.fall()
        window.setTimeout(() => setScene('done'), 1500)
        break
      case 'solved':
        break
    }
  }, [gain, level, save.settings.vibrate, setup, speak, stop])

  const send = useCallback((e: DictationEvent) => {
    const { state, fx } = stepDictation(live.current, e)
    live.current = state
    if (e.type !== 'tick' || fx.length) setS(state)
    for (const f of fx) onFx(f, state)
  }, [onFx])
  useEffect(() => { sendRef.current = send }, [send])

  useEffect(() => {
    playMusic('castle')
    setIntensity(0)
    warmVoices(level.pairs.flatMap((p) => p.hear))
    // Đấu trường chỉ đọc tên rig của boss, nên không cần dựng cả một màn đầy đủ.
    const { arena: a, ready } = mountArena(host.current!, setup.settings.graphics ?? '2d', { level: { boss: { rig: level.rig } } as Level, world: ENGLISH, look: lookOf(setup.worn), calm: isCalm(setup.settings), shake: setup.settings.shake, cue: (name, step) => { if (isSfx(name)) play(name, step) } })
    arena.current = a
    let alive = true
    void ready.then(() => {
      if (!alive) return
      setScene('intro')
      a.scene.aside(true)
      void a.scene.playIntro()
    })
    return () => {
      alive = false
      arena.current = null
      a.destroy()
    }
  }, [level, setup])

  useEffect(() => {
    if (scene !== 'loading' && scene !== 'intro') arena.current?.scene.aside(false)
  }, [scene])

  // Đồng hồ
  const running = scene === 'fight' && !paused
  useEffect(() => {
    if (!running) return
    let last = performance.now()
    let frame = requestAnimationFrame(function loop(now) {
      sendRef.current({ type: 'tick', dt: Math.min(0.1, (now - last) / 1000) })
      last = now
      const v = live.current
      arena.current?.setTension(v.status === 'typing' && !v.untimed ? 1 - v.timeLeft / v.timeTotal : 0.15)
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [running])

  // Gõ xong một câu thì tự sang câu sau; có mẹo thì chờ lâu hơn để kịp đọc.
  useEffect(() => {
    if (!running || s.status !== 'solved') return
    const timer = window.setTimeout(() => send({ type: 'next' }), s.prompt.vi ? 5200 : s.prompt.note ? 3200 : 1100)
    return () => window.clearTimeout(timer)
  }, [running, s.status, s.prompt, send])

  const pause = useCallback(() => { stop(); setPaused(true) }, [stop])
  const resume = () => {
    setPaused(false)
    if (scene === 'fight' && ['listening', 'typing'].includes(live.current.status)) onFx({ type: 'say', slow: false }, live.current)
  }
  useEffect(() => {
    if (scene === 'done' || scene === 'loading') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return pause()
      if (scene !== 'fight' || paused || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); send({ type: live.current.status === 'listening' || live.current.status === 'typing' ? 'replay' : 'next' }) }
      else if (e.key.length === 1) send({ type: 'key', char: e.key })
    }
    const onHide = () => document.hidden && pause()
    const onBack = (e: Event) => { e.preventDefault(); pause() }
    window.addEventListener('keydown', onKey)
    window.addEventListener('lgtm-back', onBack)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('lgtm-back', onBack)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [scene, paused, pause, send])

  const round = level.rounds[s.round]!
  // Gõ xong thì nghĩa và mẹo nằm đè lên bàn phím: đủ chỗ mà không xô lệch gì.
  const gloss = s.status === 'solved' && s.prompt.vi !== undefined
  const wide = scene === 'loading' || scene === 'intro' || scene === 'done' || s.status === 'won'
  return (
    <main className={`battle listen ${wide ? 'battle-cinema' : ''} ${scene === 'lesson' ? 'battle-briefing' : ''} battle-${scene}`} style={{ '--a1': ENGLISH.accent[0], '--a2': ENGLISH.accent[1] } as React.CSSProperties}>
      <section className="arena" aria-label="Đấu trường">
        <div className="canvas" ref={host} />
        {scene !== 'done' && <MenuButton onClick={() => { play('tap'); pause() }} />}
        {scene === 'fight' && s.status !== 'won' && (
          <div className="hud">
            <div className="hud-top">
              <div className="hearts" role="img" aria-label={`Còn ${s.ears} trên ${EARS} tim`}>{Array.from({ length: EARS }, (_, i) => <Heart key={i} full={i < s.ears} />)}</div>
              <div className="foe listen-foe"><b>{level.title}</b><div className="hp">{level.rounds.map((r, i) => <span key={r.title} className="hp-seg" style={{ flex: r.chars }}><i style={{ transform: `scaleX(${i < s.round ? 0 : i > s.round ? 1 : s.hp / s.maxHp})` }} /></span>)}</div></div>
              <span className="menu-gap" />
            </div>
            {s.combo >= 3 && <div className={`combo combo-${s.combo >= 10 ? 3 : s.combo >= 5 ? 2 : 1}`} key={s.combo}><b>{s.combo}</b><span>{s.combo >= 10 ? 'đánh gấp đôi' : 'combo'}</span></div>}
          </div>
        )}
      </section>

      {scene === 'loading' && <section className="panel stagecard"><p className="loading">Đang dò sóng…</p></section>}
      {scene === 'intro' && (
        <section className="panel stagecard">
          <small className="where">{ENGLISH.title} · {Number(level.id.slice(3))}</small>
          <h1>{level.title}</h1>
          <blockquote>{level.intro}</blockquote>
          <p className="sabotage"><TuTin mood="think" size={44} /><span>{level.goal} Đúng chữ nào, chữ đó bay vào boss. Sai thì nó dội ngược lại bạn!</span></p>
          <div className="ways">
            <button type="button" className={setup.record.wins ? 'ghost' : 'go'} onClick={() => { play('tap'); setScene('lesson') }}>Luyện tai trước<small>Nghe từng cặp hay nhầm. Không tính giờ.</small></button>
            <button type="button" className={setup.record.wins ? 'go' : 'ghost'} onClick={() => { play('swing'); setScene('fight') }}>Đánh thật<small>Game đọc, bạn gõ. Có 8 tim.</small></button>
          </div>
        </section>
      )}
      {scene === 'lesson' && <section className="panel"><Lesson level={level} speak={speak} onDone={() => { stop(); play('swing'); setScene('fight') }} /></section>}
      {scene === 'fight' && s.status !== 'won' && (
        <section className="panel fight listen-panel">
          <Waves on={s.status === 'listening'} />
          <Meter className={`meter-time ${s.untimed ? 'meter-off' : ''}`} read={() => (live.current.status === 'typing' && !live.current.untimed ? live.current.timeLeft / live.current.timeTotal : 1)} />
          {s.status === 'round' ? (
            <div className="round-card">
              <small>Vòng {s.round + 1} trên {level.rounds.length}</small>
              <h2>{round.title}</h2>
              <p>{round.noise === 'phone' ? 'Lần này nghe qua điện thoại rè.' : round.noise === 'cafe' ? 'Lần này trong quán đông người.' : level.rounds[0]!.from.kind === 'lines' && lineById.get(level.rounds[0]!.from.ids[0]!)?.ask ? 'Nhìn câu, nghe chữ ở chỗ trống rồi gõ vào.' : 'Nghe rồi gõ từng ký tự. Phím cách để nghe lại.'}</p>
              <button type="button" className="go" autoFocus onClick={() => send({ type: 'next' })}>Sẵn sàng</button>
            </div>
          ) : (
            <>
              <button type="button" className={`replay ${s.status === 'listening' ? 'replay-on' : ''}`} onClick={() => send({ type: 'replay' })} disabled={s.status === 'solved' || s.status === 'lost'}>
                <svg viewBox="0 0 24 24" aria-hidden><path d={SPEAKER} /></svg>
                <span>{s.status === 'listening' ? 'Đang đọc…' : s.replays === 0 ? 'Nghe lại' : 'Nghe chậm'}<small>{s.replays === 0 ? 'miễn phí một lần' : 'mất combo'}</small></span>
              </button>
              {s.prompt.ask && <Ask key={s.prompt.clips[0]} text={s.prompt.ask} show={s.prompt.show} solved={s.status === 'solved'} />}
              <Slots s={s} wrong={wrong} /><p className={`listen-note ${s.status === 'solved' ? 'listen-ok' : ''}`}>{s.status === 'solved' ? (s.prompt.vi ? undefined : s.prompt.note) ?? (s.given.length ? 'Chữ vàng là chữ được mách.' : 'Chuẩn!') : wrong ? 'Sai rồi! Nghe lại xem.' : ' '}</p>
            </>
          )}
          <div className="listen-keys">
            <div className={`keys ${gloss ? 'keys-rest' : ''}`} aria-label="Bàn phím">
              {ROWS.map((r) => <div key={r}>{[...r].map((c) => <button key={c} type="button" tabIndex={-1} disabled={s.status === 'round'} onPointerDown={(e) => { e.preventDefault(); send({ type: 'key', char: c }) }}>{c}</button>)}</div>)}
            </div>
            {gloss && (
              <div className="listen-gloss">
                <div><TuTin mood="happy" size={64} /><p><b>{s.prompt.vi}</b><span>{s.prompt.note}</span></p></div>
                <button type="button" className="go listen-next" onClick={() => send({ type: 'next' })}>Câu tiếp</button>
              </div>
            )}
          </div>
        </section>
      )}
      {scene === 'done' && (
        <section className="panel stagecard results">
          <h1>{s.status === 'won' ? `Đã hạ ${level.title}` : `${level.title} thoát được rồi`}</h1>
          {s.status === 'won' && <div className="stars" role="img" aria-label={`${dictationStars(s)} sao`}>{[0, 1, 2].map((i) => <Star key={i} on={i < dictationStars(s)} />)}</div>}
          <p className="moral">{level.victory}</p>
          <dl className="stats">
            <div><dt>Chính xác</dt><dd>{Math.round((s.right / Math.max(1, s.typed)) * 100)}%</dd></div>
            <div><dt>Combo</dt><dd>{s.maxCombo}</dd></div>
            <div><dt>Ký tự đúng</dt><dd>{s.right}</dd></div>
          </dl>
          {s.status === 'won' && <p className="loot"><Coin /><b>+{coins}</b>{coins === 0 && <span>Màn này nhận thưởng rồi</span>}</p>}
          {s.slips.length > 0 ? (
            <section className="new-cards"><h2>Câu cần nghe lại, chạm để nghe</h2>
              {s.slips.slice(-4).map((id) => lineById.get(id)!).map((l) => <button key={l.id} type="button" className="pair slip" onClick={() => void speak([l.id])}><svg viewBox="0 0 24 24" aria-hidden><path d={SPEAKER} /></svg><span lang="en">{full(l)}<small lang="vi">{l.vi}</small></span></button>)}
            </section>
          ) : s.misses.length > 0 && (
            <section className="new-cards"><h2>Bạn hay nhầm, chạm để nghe lại</h2>
              {worstPairs(s.misses).map((m) => <button key={m.want + m.got} type="button" className="pair" onClick={() => void speak([m.want.toLowerCase(), m.got.toLowerCase()], { gap: 0.6 })}><b>{m.want}</b> nghe thành <b>{m.got}</b><small>{m.times} lần</small></button>)}
            </section>
          )}
          <div className="row row-end">
            <button type="button" className="ghost" onClick={onRetry}>{s.status === 'won' ? 'Đánh lại' : 'Thử lại'}</button>
            <button type="button" className="go" onClick={onLeave}>Về bản đồ</button>
          </div>
        </section>
      )}
      {paused && (
        <div className="sheet-back">
          <div className="sheet" role="dialog" aria-label="Tạm dừng">
            <header><div><h2>Tạm dừng</h2><small>Vào nhầm màn thì cứ thoát ra nha.</small></div></header>
            <div className="sheet-body"><SettingsPanel /></div>
            <footer><button type="button" className="ghost" onClick={onLeave}>Thoát</button><button type="button" className="go" autoFocus onClick={resume}>{scene === 'fight' ? 'Đánh tiếp' : 'Ở lại'}</button></footer>
          </div>
        </div>
      )}
    </main>
  )
}

