import { useCallback, useEffect, useRef, useState } from 'react'
import { mountArena, type Arena } from '../arena'
import { buzz, isSfx, play, playMusic, setIntensity } from '../audio'
import basicsChapter from '../content/basics'
import type { Level, World } from '../content/schema'
import { canAbort, canOverdrive, canUse, type BattleFx, type BattleOptions, type BattleState, type ItemId } from '../engine/battle'
import { LESSON_COINS, stars, winCoins } from '../engine/economy'
import type { Tally as QuestTally } from '../engine/quests'
import { AMBUSH_ID } from '../engine/ambush'
import { HARD_COINS, hardLevel, hardOptions } from '../engine/hard'
import { lessonLevel } from '../engine/lesson'
import { mostTellingRun } from '../engine/pipeline'
import { OVERDRIVE_SECONDS } from '../engine/overdrive'
import { isGone, readyIds, settle } from '../engine/wanted'
import { items as itemList, lookOf, relics as relicList } from '../content/shop'
import { applyLog, emptyRecord, itemCount } from '../save'
import { TuTin } from './art'
import { Briefing } from './Briefing'
import { tricks, type Trick } from '../content/tricks'
import { CounterPanel } from './Counter'
import { VolleyPanel } from './Volley'
import { hasRelic } from './Shop'
import './extras.css'
import { Friends } from './Friends'
import { daysLeft } from '../save/calendar'
import { Hint } from './Hint'
import { Peek, StampPanel } from './Stamp'
import { Hud, MenuButton } from './Hud'
import { Meter } from './Meter'
import { Overdrive } from './Overdrive'
import { KIND_NAMES, QuestionPanel, Verdict, isTall } from './QuestionPanel'
import { useOneTap } from './useOneTap'
import { useRoom } from './useRoom'
import { Defeat, Victory, type Reward } from './Results'
import { SettingsPanel } from './Settings'
import { isCalm, useStore } from './store'
import { Story } from './Story'
import { Say, useWords } from './Words'
import { useBattle } from './useBattle'

export type Mode = 'learn' | 'fight'
/** Vào thẳng một trận, bỏ qua màn ra mắt. null là đi từ màn ra mắt để chọn. */
export type Start = { mode: Mode; at: 'minions' | 'boss'; bridge?: boolean; phase?: number; hard?: boolean } | null

interface Props {
  level: Level
  world: World
  start: Start
  /** Chiêu dựng riêng cho trận này, thay cho chiêu của màn. Trận Phục Kích dùng nó cho Cặp Song Sinh. */
  trick?: Trick | undefined
  onLeave: () => void
  onMedals?: () => void
  onNext?: (id: string) => void
  onRetry: (start: Start) => void
  /** Leo Tháp Đêm: một tầng trong chuỗi. Xong tầng thì báo ra ngoài thay vì hiện bảng kết quả. */
  climb?: { floor: number; hearts: number; meter: number; items: readonly ItemId[]; pace: number; onDone: (s: BattleState) => void }
}
type Scene = 'loading' | 'intro' | 'briefing' | 'battle' | 'finale' | 'done'

const KIND_ICONS = {
  parry: 'M12 3L20 6V12C20 17 16 20 12 22C8 20 4 17 4 12V6Z',
  spot: 'M10 4A6 6 0 1 1 9.9 4ZM15 15L21 21',
  forge: 'M4 20L13 11M11 5L19 13L16 16L8 8ZM14 3L21 10',
  order: 'M3 6H9V12H3ZM15 12H21V18H15ZM9 9H15V15',
  trace: 'M3 12C7 5 17 5 21 12C17 19 7 19 3 12ZM12 9A3 3 0 1 1 11.9 9',
  oral: 'M4 5H20V16H12L7 21V16H4Z',
} as const

/** Rung điện thoại theo khoảnh khắc trên đấu trường. */
const BUZZ: Record<string, number | number[]> = { hurt: [50, 40, 90], crit: 35, hit: 14, break: [30, 30, 70], stamp: [90], slam: 60, death: [40, 40, 40, 40, 120] }

export function BattleScreen({ level, world, start, trick, onLeave, onMedals = onLeave, onNext = onLeave, onRetry, climb }: Props) {
  const { save, update, gain } = useStore()
  const { settings } = save
  // Những thứ chốt lúc vào trận; đổi thiết lập giữa trận thì trận sau mới áp dụng.
  const [setup] = useState(() => {
    const record = save.levels[level.id] ?? emptyRecord()
    const lesson = lessonLevel(level, save.basics ? null : basicsChapter)
    const items = climb ? climb.items : (save.bag ?? []).filter((id) => itemCount(save, id) > 0)
    return {
      record,
      lesson,
      items,
      relics: (save.relics ?? []).filter((id) => hasRelic(save, id)),
      first: readyIds(save.wanted ?? {}, Date.now()),
      wanted: save.wanted ?? {},
      look: lookOf(save.worn),
      seed: Math.floor(Math.random() * 2 ** 31),
      learned: (record.learned ?? 0) > 0,
      knows: record.wins > 0 || record.lossStreak > 0,
      settings,
    }
  })
  /** Truyện của chương đang mở; `replay` là mở lại giữa lúc đang đánh. */
  const [hard, setHard] = useState(start?.hard ?? false)
  const [story, setStory] = useState<{ index: number; replay: boolean } | null>(null)
  const { term } = useWords()
  const [scene, setScene] = useState<Scene>('loading')
  const [overlay, setOverlay] = useState<'pause' | 'hint' | 'peek' | null>(null)
  const [taunt, setTaunt] = useState<string | null>(null)
  const [reward, setReward] = useState<Reward | null>(null)

  // Máy không vẽ được cả 2D lẫn 3D thì ra màn cứu hộ, đừng đứng mãi ở chữ "đang thắp đèn".
  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash
  const host = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const arena = useRef<Arena | null>(null)
  const vibrate = useRef(settings.vibrate)
  useEffect(() => {
    vibrate.current = settings.vibrate
  }, [settings.vibrate])

  const finish = useCallback((s: BattleState) => {
    const now = Date.now()
    const right = s.log.filter((e) => e.correct).length
    const settled = s.gentle ? { list: setup.wanted, caught: [] } : settle(setup.wanted, s.log, now)
    const work: QuestTally = { right, crit: s.tally.crits, counter: s.tally.counters ?? 0, packet: s.tally.packets ?? 0, caught: settled.caught.length }
    if (climb) {
      gain({ change: (v) => ({ ...v, cards: applyLog(v.cards, s.log, now, daysLeft(v.examDate, new Date(now))), wanted: settle(v.wanted ?? {}, s.log, now).list }), tally: { ...work, ...(s.status === 'won' ? { floor: 1 } : {}) } })
      return
    }
    const { record } = setup
    const won = s.status === 'won'
    const ambush = level.id === AMBUSH_ID
    const first = s.gentle ? !setup.learned : record.wins === 0
    const spent = setup.items.filter((id) => !s.items.includes(id))
    const newWin = won && !s.gentle && first && !ambush
    const relic = newWin ? relicList.find((r) => r.boss === level.id) : undefined
    // Quà lần đầu hạ boss: trùm cho món quý nhất, boss thường thì luân phiên.
    const gift: ItemId | undefined = newWin ? (level.isWorldBoss ? 'rollback' : Number(level.id.slice(3)) % 2 ? 'linter' : 'coffee') : undefined
    const earned = !won ? 0 : s.gentle ? 1 : stars(s.tally)
    const pays = !won || ambush ? [] : s.gentle ? [{ key: `lesson:${level.id}`, amount: LESSON_COINS, label: 'Học xong màn mới' }] : [
      { key: `win:${level.id}`, amount: winCoins(s.tally, level.isWorldBoss), label: level.isWorldBoss ? 'Hạ trùm lần đầu' : 'Hạ boss lần đầu' },
      ...(hard ? [{ key: `hard:${level.id}`, amount: HARD_COINS, label: 'Chế độ Khó lần đầu' }] : []),
    ]
    const { got, done, medals } = gain({
      pays,
      tally: { ...work, ...(s.gentle ? { lesson: 1 } : ambush ? { ambush: 1 } : won ? { win: 1, ...(newWin ? { newWin: 1 } : {}), ...(earned === 3 ? { perfect: 1 } : {}) } : {}) },
      change: (v) => {
        // Lấy bản mới nhất chứ không lấy bản lúc vào trận: cửa sổ khác hay lần đồng bộ có thể vừa ghi thêm.
        const record = v.levels[level.id] ?? emptyRecord()
        const base = { ...v, cards: applyLog(v.cards, s.log, now, daysLeft(v.examDate, new Date(now))) }
        if (s.gentle) {
          return {
            ...base, seen: [...new Set([...v.seen, ...level.teaches])],
            levels: { ...v.levels, [level.id]: { ...record, stars: Math.max(record.stars, 1), learned: (record.learned ?? 0) + 1, chapter: 0, teaches: level.teaches, seconds: record.seconds + Math.round(s.elapsed) } },
          }
        }
        return {
          ...base,
          wanted: settle(v.wanted ?? {}, s.log, now).list,
          used: spent.reduce((u, id) => ({ ...u, [`${v.device}:${id}`]: (u[`${v.device}:${id}`] ?? 0) + 1 }), v.used),
          gifts: gift ? { ...v.gifts, [`win:${level.id}`]: gift } : v.gifts,
          relics: relic && !(v.relics ?? []).length ? [relic.id] : v.relics,
          levels: {
            ...v.levels,
            [level.id]: {
              ...record,
              stars: Math.max(record.stars, earned),
              teaches: level.teaches,
              wins: record.wins + (won ? 1 : 0),
              lossStreak: won ? 0 : record.lossStreak + 1,
              bestCombo: Math.max(record.bestCombo, s.tally.maxCombo),
              ...(hard && won ? { hard: true } : {}),
              recent: [...new Set(s.log.map((e) => e.questionId))],
              seconds: record.seconds + Math.round(s.elapsed),
            },
          },
        }
      },
    }, won)
    setReward({ got, done, medals, relic, gift, hard, tally: s.tally, stars: earned, seconds: s.elapsed, log: s.log, first, lesson: s.gentle, again: won && !ambush && got.length === 0 })
  }, [climb, gain, hard, level.id, level.isWorldBoss, level.teaches, setup])

  const onFx = useCallback((fx: BattleFx, s: BattleState) => {
    const q = s.current?.q
    const ordered = (fx.type === 'hit' || fx.type === 'hurt') && fx.answer?.kind === 'order' ? fx.answer.ids : null
    // phase-break đi kèm một câu xếp ống thì phải chờ request chạy hết đường.
    const afterRun = fx.type === 'phase-break' && s.resolution?.answer?.kind === 'order' ? s.resolution.answer.ids : null
    const ids = ordered ?? afterRun
    const run = ids && q?.kind === 'order' ? mostTellingRun(ids.map((id) => q.items.find((i) => i.id === id)!), q.simulate) : null
    // Boss chỉ có ba mức giận, còn phần học thì nhiều chương hơn: chia đều ra.
    const tier = (i: number) => (s.gentle ? Math.min(2, Math.floor((i * 3) / s.level.phases.length)) : i)
    arena.current?.play('index' in fx ? { ...fx, index: tier(fx.index) } : fx, run, q?.kind ?? 'parry')
    arena.current?.scene.setCombo(s.combo)

    switch (fx.type) {
      case 'banner':
        setIntensity(s.gentle || fx.stage === 'minions' ? 1 : Math.min(3, fx.index + 1))
        if (s.gentle) {
          setStory({ index: fx.index, replay: false })
          // Nhớ chương đang học, để lần sau vào học tiếp. Chương vỡ lòng thì nhớ riêng.
          const own = fx.index - (s.level.school.length - level.school.length)
          if (own >= 0) update((v) => ({ ...v, basics: true, levels: { ...v.levels, [level.id]: { ...(v.levels[level.id] ?? emptyRecord()), chapter: own } } }))
        }
        break
      case 'ask':
        setTaunt(null)
        break
      case 'hurt':
        setTaunt(s.stage === 'boss' ? level.boss.taunts[s.tally.answered % level.boss.taunts.length]! : null)
        break
      case 'hit':
        setTaunt(null)
        if (s.combo === 5 || s.combo === 10) setIntensity(3)
        break
      case 'overdrive-start':
        play('meter')
        break
      case 'overdrive-key':
        play(fx.hit ? 'key' : 'miss', s.overdrive ? s.overdrive.chunks.filter((c) => c.used).length : 0)
        break
      case 'overdrive-end':
        if (!fx.success) play('drop')
        break
      case 'boss-down':
        finish(s)
        setIntensity(0)
        setTaunt(null)
        setScene('finale')
        break
      case 'defeat':
        finish(s)
        setIntensity(0)
        play('lose')
        setTaunt(null)
        window.setTimeout(() => (climb ? climb.onDone(s) : setScene('done')), 1500)
        break
      case 'trick':
        setTaunt(s.volley!.trick.shout)
        break
      case 'thrown':
        if (s.volley?.slips) play('stamp')
        if (!fx.ok) play('miss')
        break
      case 'trick-end':
        setTaunt(null)
        break
      case 'counter':
        play('swing')
        break
      case 'counter-end':
        if (!fx.success) play('drop')
        break
      case 'item':
      case 'revive':
      case 'meter-full':
      case 'phase-break':
        break
    }
  }, [climb, finish, level, update])

  /** `bridge`: vào thẳng các chương nối ví dụ với code, cho người đã nghe truyện rồi. */
  const optionsFor = (m: Mode, at: 'minions' | 'boss', bridge = false): BattleOptions =>
    m === 'learn'
      ? { seed: setup.seed, gentle: true, from: bridge ? setup.lesson.school.findIndex((c) => c.bridge) : (setup.record.chapter ?? 0) }
      : {
          seed: setup.seed, recent: (setup.record.recent ?? []).filter((id) => !setup.wanted[id] || isGone(setup.wanted[id])), first: setup.first, startAt: at, startPhase: start?.phase,
          timeScale: setup.record.lossStreak >= 2 && !hard ? 1.2 : 1, untimed: setup.settings.untimed, relics: setup.relics, items: setup.items, trick: trick ?? tricks[level.id], stamps: true, ...(hard ? hardOptions : {}),
          ...(climb ? { carry: { hearts: climb.hearts, meter: climb.meter }, timeScale: climb.pace } : {}),
        }
  const { state: s, live, send, restart } = useBattle(
    start?.mode === 'learn' ? setup.lesson : hard ? hardLevel(level) : level,
    optionsFor(start?.mode ?? 'fight', start?.at ?? 'minions', start?.bridge),
    scene !== 'battle' || overlay !== null || story !== null || term !== null,
    onFx,
  )

  useEffect(() => {
    playMusic(world.scene)
    setIntensity(0)
    const { arena: a, ready } = mountArena(host.current!, setup.settings.graphics ?? '2d', {
      level, world, look: setup.look,
      calm: isCalm(setup.settings),
      shake: setup.settings.shake,
      cue(name, step) {
        if (isSfx(name)) play(name, step)
        const pattern = BUZZ[name]
        if (pattern) buzz(pattern, vibrate.current)
      },
    })
    arena.current = a
    let alive = true
    void ready.then(() => {
      if (!alive) return
      if (start) {
        a.scene.skipIntro()
        setScene('battle')
      } else {
        setScene('intro')
        a.scene.aside(true)
        void a.scene.playIntro()
      }
    }).catch((e: unknown) => { if (alive) setCrash(e instanceof Error ? e : new Error(String(e))) })
    return () => {
      alive = false
      arena.current = null
      a.destroy()
    }
  }, [level, world, start, setup])

  useEffect(() => {
    if (scene !== 'loading' && scene !== 'intro') arena.current?.scene.aside(false)
  }, [scene])

  // Đòn trườn tới theo đúng đồng hồ của câu hỏi.
  useEffect(() => {
    if (scene !== 'battle') return
    let frame = requestAnimationFrame(function loop() {
      const v = live.current
      if (v.status === 'asking') arena.current?.setTension(v.untimed ? 0.3 : 1 - v.timeLeft / v.timeTotal)
      frame = requestAnimationFrame(loop)
    })
    return () => cancelAnimationFrame(frame)
  }, [scene, live])

  useEffect(() => {
    if (scene !== 'finale') return
    if (climb) {
      // Leo tháp thì không dừng lại ăn mừng: boss vừa đổ là chọn quà rồi lên tầng.
      const timer = window.setTimeout(() => climb.onDone(live.current), 1100)
      return () => window.clearTimeout(timer)
    }
    // Đợi khung hình rộng ra xong rồi mới diễn, để canh giữa cho đúng.
    const timer = window.setTimeout(() => {
      void arena.current?.scene.playVictory(level.overdrive[0]!).then(() => {
        play('win')
        setScene((now) => (now === 'finale' ? 'done' : now))
      })
    }, 350)
    return () => window.clearTimeout(timer)
  }, [climb, live, scene, level.overdrive])

  // Nút Back của điện thoại, hoặc chuyển sang ứng dụng khác: tạm dừng, không thoát trận.
  const inFight = scene === 'battle' && s.status !== 'won' && s.status !== 'lost'
  const canPause = inFight || scene === 'intro' || scene === 'briefing'
  useEffect(() => {
    if (!canPause) return
    const pause = () => setOverlay((o) => o ?? 'pause')
    const onHide = () => document.hidden && pause()
    const onBack = (e: Event) => {
      e.preventDefault()
      pause()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('lgtm-back', onBack)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('lgtm-back', onBack)
    }
  }, [canPause])

  const openHint = useCallback(() => {
    play('hint')
    send({ type: 'hint', level: 1 })
    setOverlay('hint')
  }, [send])
  const next = useCallback(() => {
    play('tap')
    send({ type: 'next' })
  }, [send])

  useEffect(() => {
    if (!canPause) return
    const onKey = (e: KeyboardEvent) => {
      if (live.current.status === 'overdrive' && e.key !== 'Escape') return
      if (e.key === 'Escape') setOverlay((o) => (o ? null : 'pause'))
      else if (!inFight || story) return
      else if (overlay === null && e.key === 'h' && live.current.status === 'asking') openHint()
      else if (overlay === null && (e.key === 'Enter' || e.key === ' ') && ['resolved', 'banner', 'counter', 'trick'].includes(live.current.status) && !(e.target instanceof HTMLButtonElement)) next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inFight, canPause, overlay, story, openHint, next, live])

  const typeOverdrive = useCallback((char: string) => send({ type: 'od-type', char }), [send])
  const preview = useCallback<Arena['previewOrder']>((items) => arena.current?.previewOrder(items), [])

  const learn = (bridge = false) => {
    play('tap')
    restart(setup.lesson, optionsFor('learn', 'boss', bridge))
    setScene('battle')
  }
  const goHard = () => {
    play('roar')
    setHard(true)
    restart(hardLevel(level), { ...optionsFor('fight', 'minions'), ...hardOptions })
    setScene('battle')
  }
  const throwAt = useCallback((bin: number) => { if (overlay === null) send({ type: 'throw', bin }) }, [send, overlay])
  const pickCounter = useCallback((pick: string) => { play('swing'); send({ type: 'counter', pick }) }, [send])
  const closeStory = () => {
    play('swing')
    setStory(null)
    // Đọc truyện xong là vào câu đầu tiên ngay, không cần thêm lời dẫn.
    if (!story?.replay) send({ type: 'next' })
  }

  const q = s.current?.q
  const asked = q ? `${q.id}-${s.tally.answered - (s.resolution ? 1 : 0)}` : null
  useRoom(body, story || !inFight ? null : s.status === 'trick' && s.volley?.slips ? `phieu-${s.volley.at}` : asked)
  const volleyBar = <Meter className={`meter-time ${s.untimed ? 'meter-off' : ''}`} read={() => { const v = live.current.volley; return !v || v.picked.length > v.at ? 0 : v.timeLeft / v.timeTotal }} />
  const peek = () => { play('hint'); setOverlay('peek') }
  const oneTap = useOneTap(`${scene} ${s.status} ${asked} ${s.volley?.at} ${s.items.length} ${overlay} ${story?.index}`)
  const wide = scene === 'loading' || scene === 'intro' || scene === 'finale' || scene === 'done'
  return (
    <main onClickCapture={oneTap} data-scene={world.scene} className={`battle ${wide ? 'battle-cinema' : ''} battle-${scene === 'battle' && story ? 'briefing' : scene} ${isTall(q) && !story ? 'battle-tall' : ''} ${scene !== 'battle' ? '' : s.gentle ? 'battle-learn' : q && 'pic' in q && q.pic && !story ? 'battle-pic' : ''}`} style={{ '--a1': world.accent[0], '--a2': world.accent[1] } as React.CSSProperties}>
      <section className="arena" aria-label="Đấu trường">
        <div className="canvas" ref={host} />
        {scene === 'battle' && !story && <Hud s={s} onPause={() => setOverlay('pause')} />}
        {(canPause || scene === 'loading') && (scene !== 'battle' || story) && <MenuButton onClick={() => { play('tap'); setOverlay('pause') }} />}
        {scene === 'battle' && !story && s.status === 'asking' && q?.intent && <p className="intent"><span>Sắp ra đòn</span>{q.intent}</p>}
        {taunt && <p className="taunt">{taunt}</p>}
        {scene === 'battle' && !s.gentle && s.status === 'banner' && (
          <button type="button" className="banner" onClick={next}>
            <small>{climb ? level.title : s.stage === 'minions' ? 'Khởi động' : `Pha ${s.index + 1} trên ${level.phases.length}`}</small>
            <b>{s.stage === 'minions' ? 'Dọn lính lác' : level.phases[s.index]!.title}</b>
          </button>
        )}
      </section>

      {scene === 'loading' && <section className="panel stagecard"><p className="loading">Đang thắp đèn đấu trường…</p></section>}

      {scene === 'intro' && (
        <section className="panel stagecard">
          <small className="where">{world.title} · {level.id.replace('-', '.').replace(/^0|\.0/g, (m) => (m === '0' ? '' : '.'))}</small>
          <h1>{level.title}</h1>
          <blockquote>{level.boss.intro}</blockquote>
          <p className="sabotage"><TuTin mood="shock" size={44} /><span><Say>{level.boss.sabotage}</Say></span></p>
          <div className="ways">
            <button type="button" className={setup.learned ? 'ghost' : 'go'} autoFocus={!setup.learned} onClick={() => learn()}>
              {setup.record.chapter ? 'Học tiếp' : setup.learned ? 'Học lại từ đầu' : 'Học rồi đánh'}
              <small>Truyện tranh và câu dễ. Không tính giờ, không thua.</small>
            </button>
            <button type="button" className={setup.learned ? 'go' : 'ghost'} autoFocus={setup.learned} onClick={() => { play('tap'); setScene(setup.knows ? 'battle' : 'briefing') }}>
              Đánh thật
              <small>Có đồng hồ và 5 tim. Dành cho lúc đã hiểu bài.</small>
            </button>
          </div>
          {(setup.knows || setup.learned) && (
            <div className="row">
              {setup.learned && <button type="button" className="link" onClick={() => learn(true)}>Ôn phần nối với code</button>}
              {setup.knows && <button type="button" className="link" onClick={() => setScene('briefing')}>Xem lại cách đánh</button>}
              {setup.record.stars >= 2 && setup.record.wins > 0 && level.id !== AMBUSH_ID && <button type="button" className="hard-btn" onClick={goHard}>{setup.record.hard ? 'Đánh lại chế độ Khó' : `Chế độ Khó: 3 tim, +${HARD_COINS} xu`}</button>}
            </div>
          )}
        </section>
      )}

      {scene === 'briefing' && <section className="panel"><Briefing level={level} world={world.scene} onDone={() => { play('swing'); update((v) => ({ ...v, seen: [...new Set([...v.seen, ...level.teaches])] })); setScene('battle') }} /></section>}

      {scene === 'battle' && story && (
        <section className="panel"><Story key={story.index} world={world.scene} chapter={s.level.school[story.index]!} number={story.index + 1} count={s.level.school.length} replay={story.replay} onDone={closeStory} /></section>
      )}

      {scene === 'battle' && !story && (
        <section className={`panel fight ${s.status === 'overdrive' ? 'fight-od' : ''}`}>
          {s.status === 'overdrive' && s.overdrive ? (
            <Overdrive od={s.overdrive} onPick={(index) => send({ type: 'od-pick', index })} onType={typeOverdrive} bar={<Meter className="meter-gold" read={() => (live.current.overdrive?.timeLeft ?? 0) / OVERDRIVE_SECONDS} />} />
          ) : s.status === 'trick' && s.volley?.slips ? (
            <StampPanel s={s} body={body} onThrow={throwAt} onNext={next} onHint={peek} bar={volleyBar} friends={<Friends scene={world.scene} mood="hurry" />} />
          ) : s.status === 'trick' && s.volley ? (
            <VolleyPanel s={s} onThrow={throwAt} onNext={next} onHint={peek} friends={<Friends scene={world.scene} mood="hurry" />} bar={volleyBar} />
          ) : s.status === 'counter' && s.counter ? (
            <CounterPanel friends={<Friends scene={world.scene} mood={!s.counter.done ? 'argue' : s.counter.picked === s.counter.answer ? 'happy' : 'oops'} />} s={s} onPick={pickCounter} onNext={next} bar={<Meter className={`meter-time ${s.untimed ? 'meter-off' : ''}`} read={() => { const c = live.current.counter; return !c || c.done ? 0 : c.timeLeft / c.timeTotal }} />} />
          ) : s.current && q && inFight ? (
            <>
              <Meter className={`meter-time ${s.untimed ? 'meter-off' : ''}`} read={() => (live.current.status !== 'asking' ? 0 : live.current.untimed ? 1 : live.current.timeLeft / live.current.timeTotal)} />
              <header className="panel-head">
                <span className="kind"><svg viewBox="0 0 24 24" aria-hidden><path d={KIND_ICONS[q.kind]} /></svg>{KIND_NAMES[q.kind]}</span>
                {s.gentle ? (
                  <button type="button" className="hint-btn again" onClick={() => { play('tap'); setStory({ index: s.index, replay: true }) }}><svg viewBox="0 0 24 24" aria-hidden><path d="M3 5C7 4 10 5 12 7C14 5 17 4 21 5V19C17 18 14 19 12 21C10 19 7 18 3 19ZM12 7V21" /></svg>Xem lại truyện</button>
                ) : canOverdrive(s) ? (
                  <button type="button" className="od-ready" onClick={() => send({ type: 'overdrive' })}>Overdrive!</button>
                ) : (
                  <span className="od-meter" role="img" aria-label={`Overdrive ${s.meter}%`}><i style={{ transform: `scaleX(${s.meter / 100})` }} /></span>
                )}
                <button type="button" className="hint-btn" disabled={s.status !== 'asking'} onClick={openHint}><svg viewBox="0 0 24 24" aria-hidden><path d="M9 18H15M10 21H14M12 3A6 6 0 0 0 8.5 14C9.3 14.7 9 15.5 9 16H15C15 15.5 14.7 14.7 15.5 14A6 6 0 0 0 12 3Z" /></svg>Gợi ý</button>
              </header>
              {s.status === 'asking' && !s.gentle && (canAbort(s) || s.items.length > 0 || setup.first.includes(q.id)) && (
                <div className="bag">
                  {setup.first.includes(q.id) && !s.missed.includes(q.id) && <span className="bag-old">Kẻ thù cũ!</span>}
                  {itemList.filter((it) => s.items.includes(it.id)).map((it) => it.id === 'rollback'
                    ? <span key={it.id} className="bag-idle" title={it.say}><svg viewBox="0 0 24 24" aria-hidden><path d={it.icon} /></svg>{it.name}</span>
                    : <button key={it.id} type="button" disabled={!canUse(s, it.id)} title={it.say} onClick={() => { play('coin'); send({ type: 'item', id: it.id }) }}><svg viewBox="0 0 24 24" aria-hidden><path d={it.icon} /></svg>{it.name}</button>)}
                  {canAbort(s) && <button type="button" onClick={() => { play('swing'); send({ type: 'abort' }) }}><svg viewBox="0 0 24 24" aria-hidden><path d={relicList.find((x) => x.id === 'abort')!.icon} /></svg>Đổi câu</button>}
                </div>
              )}
              <div className="panel-body" ref={body} key={asked}>
                <QuestionPanel shown={s.current} resolution={s.resolution} onAnswer={(answer) => send({ type: 'answer', answer })} onPreview={preview} friends={s.resolution ? null : <Friends scene={world.scene} mood={s.untimed ? 'calm' : 'hurry'} />} />
                {s.status === 'resolved' && s.resolution && (
                  <Verdict shown={s.current} resolution={s.resolution} gentle={s.gentle} onNext={next} friends={<Friends scene={world.scene} mood={s.resolution.correct ? 'happy' : 'oops'} />}
                    bar={s.resolution.auto !== null && !s.untimed ? <Meter className="meter-auto" read={() => { const r = live.current.resolution; return r?.auto ? r.auto / r.autoTotal : 0 }} /> : null} />
                )}
              </div>
            </>
          ) : (
            <div className="ready"><p>{s.gentle ? 'Chương tiếp theo…' : s.status === 'lost' ? 'Hết tim rồi…' : s.stage === 'minions' ? 'Lính tới đây! Mỗi câu một con.' : level.boss.taunts[s.index % level.boss.taunts.length]}</p><Friends scene={world.scene} mood={s.status === 'lost' ? 'oops' : 'ready'} /></div>
          )}
        </section>
      )}

      {scene === 'finale' && <section className="panel stagecard"><blockquote>{level.boss.defeat}</blockquote><button type="button" className="link" onClick={() => (climb ? climb.onDone(live.current) : setScene('done'))}>Bỏ qua</button></section>}

      {scene === 'done' && reward && (
        <section className="panel stagecard results">
          {s.status === 'won' ? (
            <Victory level={level} reward={reward} onAgain={() => onRetry(null)} onFight={() => onRetry({ mode: 'fight', at: 'minions' })} onLeave={onLeave} onMedals={onMedals} onNext={onNext} />
          ) : (
            <Defeat level={level} reward={reward} state={s} onAgain={() => onRetry({ mode: 'fight', at: 'boss', hard, phase: setup.relics.includes('commit') && s.stage === 'boss' ? s.index : undefined })} learned={setup.learned} onLearn={() => onRetry({ mode: 'learn', at: 'boss', bridge: setup.learned })} onLeave={onLeave} />
          )}
        </section>
      )}

      {overlay === 'hint' && q && <Hint q={q} gentle={s.gentle} used={s.hint} cards={save.cards} onUse={(l) => send({ type: 'hint', level: l })} onClose={() => { play('tap'); setOverlay(null) }} />}
      {overlay === 'peek' && s.volley && <Peek slip={s.volley.slips?.[s.volley.at]?.q ?? null} task={s.volley.trick.apart ?? s.volley.trick.task} teaches={s.volley.trick.concepts ?? level.teaches} cards={save.cards} onClose={() => { play('tap'); setOverlay(null) }} />}
      {overlay === 'pause' && (
        <div className="sheet-back">
          <div className="sheet" role="dialog" aria-label="Tạm dừng">
            <header><div><h2>Tạm dừng</h2><small>{s.gentle && scene === 'battle' ? 'Thoát ra lúc nào cũng được, lần sau học tiếp đúng chương này.' : inFight ? climb ? 'Thoát ra là đêm nay dừng ở đây.' : 'Thoát giữa trận thì trận này không được tính.' : 'Vào nhầm màn thì cứ thoát ra nha.'}</small></div></header>
            <div className="sheet-body"><SettingsPanel /></div>
            <footer>
              <button type="button" className="ghost" onClick={onLeave}>Thoát</button>
              <button type="button" className="go" autoFocus onClick={() => setOverlay(null)}>{s.gentle && scene === 'battle' ? 'Học tiếp' : inFight ? 'Đánh tiếp' : 'Ở lại'}</button>
            </footer>
          </div>
        </div>
      )}
    </main>
  )
}
