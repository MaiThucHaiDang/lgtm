import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { playMusic, setIntensity, suspendAudio, unlockAudio, play } from '../audio'
import { CloudProvider, useCloud } from '../cloud'
import { catalog, worldById } from '../content'
import { listenLevels, type ListenLevel } from '../content/english'
import type { Level } from '../content/schema'
import { ambushLevel } from '../engine/ambush'
import { twinTrick } from '../engine/twins'
import type { Trick } from '../content/tricks/types'
import type { Go } from '../engine/quests'
import { affordable } from '../engine/rank'
import { Rng } from '../engine/rng'
import { wireBack } from '../native'
import { askPersist } from '../save'
import { allMedals, waiting } from '../save/medals'
import { Account } from './Account'
import { TuTin } from './art'
import logo from './art/logo-word.webp'
import type { Start } from './BattleScreen'
import { loadEngine } from '../arena'
import { Codex } from './Codex'
import { Critique } from './Critique'
import { Exam } from './Exam'
import { Hall } from './Hall'
import { Home } from './Home'
import { isLearned, knownLevels, nextLevel, stopOf, stops } from './journey'
import { swap, watchTaps, type Move } from './motion'
import { NameTag } from './NameTag'
import { Pick } from './Pick'
import { SignIn } from './SignIn'
import { Progress } from './Progress'
import { QuestsPage } from './Quests'
import { Rank } from './Rank'
import { Rooms, type Room } from './Rooms'
import { SettingsPanel } from './Settings'
import { Shop } from './Shop'
import { StoreProvider, useStore } from './store'
import { StreakSheet } from './Streak'
import { TabBar, tabIndex, type Tab } from './TabBar'
import { Toasts } from './Toasts'
import { Town } from './Town'
import { TripRoom } from './Trip'
import { Update } from './Update'
import { Viva } from './Viva'
import { WordProvider } from './Words'
import { WorldMap } from './WorldMap'

// Phaser nặng nhất game: tải ngầm khi người chơi còn đang nhìn trang chính.
const loadBattle = () => import('./BattleScreen').then((m) => ({ default: m.BattleScreen }))
const BattleScreen = lazy(loadBattle)
const Climb = lazy(() => import('./Climb').then((m) => ({ default: m.Climb })))
const Listen = lazy(() => import('./Listen').then((m) => ({ default: m.Listen })))

type Screen =
  | { name: 'title' | 'signin' | 'pick' }
  | { name: 'tab' }
  | { name: 'quests' | 'codex' | 'climb' | 'critique' | 'trip' | 'exam' | 'progress' | 'medals' }
  | { name: 'viva'; short: boolean }
  | { name: 'battle'; level: Level; start: Start; attempt: number; trick?: Trick }
  | { name: 'listen'; level: ListenLevel; attempt: number }
/** Cảnh chiếm trọn màn hình, không có thị trấn phía sau. */
const FULL = new Set<Screen['name']>(['battle', 'climb', 'listen'])

function Game() {
  const cloud = useCloud()
  const { save, live, setSettings } = useStore()
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [tab, setTab] = useState<Tab>('home')
  const [stop, setStop] = useState<number | null>(null)
  /** Trang bản đồ đang xem, để đi tab khác rồi quay lại vẫn ở chỗ cũ. */
  const seen = useRef<number | null>(null)
  const setSeen = useCallback((i: number) => { seen.current = i }, [])
  const [sheet, setSheet] = useState<'settings' | 'streak' | null>(null)
  // Lỗi trong hàm bất đồng bộ thì React không thấy: ném lại lúc vẽ để màn cứu hộ bắt được.
  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash

  useEffect(() => watchTaps(), [])
  useEffect(() => { void wireBack() }, [])
  // Chơi 3D thì nhờ service worker tải sẵn mô hình, để mất mạng vẫn đánh được.
  const graphics = save.settings.graphics
  useEffect(() => { if (graphics === '3d' && 'serviceWorker' in navigator) void navigator.serviceWorker.ready.then((r) => r.active?.postMessage('3d')) }, [graphics])
  useEffect(() => {
    const onHide = () => suspendAudio(document.hidden)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const show = (move: Move, next: Screen) => swap(move, () => { setSheet(null); setScreen(next) })
  const goTab = (t: Tab) => {
    swap(tabIndex(t) > tabIndex(tab) ? 'right' : 'left', () => { if (t === 'map') setStop(seen.current ?? stop); setTab(t); setSheet(null); setScreen({ name: 'tab' }) })
  }
  const goMap = (index: number) => swap('in', () => { seen.current = index; setStop(index); setTab('map'); setScreen({ name: 'tab' }) })
  const back = useCallback(() => {
    playMusic('menu')
    setIntensity(1)
    swap('out', () => { setSheet(null); setScreen({ name: 'tab' }) })
  }, [])
  const tapBack = () => { play('tap'); back() }

  const enter = async (id: string) => {
    const english = listenLevels.find((l) => l.id === id)
    const level = english ? null : await catalog.find((l) => l.id === id)!.load()
    // Đánh xong quay ra thì thấy đúng trang có màn vừa đánh.
    seen.current = stopOf(id)
    setStop(stopOf(id))
    show('iris', english ? { name: 'listen', level: english, attempt: 0 } : { name: 'battle', level: level!, start: null, attempt: 0 })
  }
  const go = (id: string) => void enter(id).catch(setCrash)
  const ambush = async (only?: string[]) => {
    play('swing')
    const s = live()
    const known = knownLevels(s)
    const [learned, { twins }] = await Promise.all([Promise.all((only ? known.filter((l) => only.includes(l.id)) : known).map((l) => l.load())), import('../content/twins')])
    const rng = new Rng(Math.floor(Math.random() * 2 ** 31))
    const level = ambushLevel(learned, s.cards, Date.now(), rng)
    if (level) show('iris', { name: 'battle', level, start: { mode: 'fight', at: 'minions' }, attempt: 0, trick: twinTrick(twins, learned, s.cards, Date.now(), rng) })
  }
  const startAmbush = (only?: string[]) => void ambush(only).catch(setCrash)
  const open = (room: Room) => {
    if (room === 'ambush') return startAmbush()
    if (room === 'listen') return goMap(stops.length - 1)
    show(room === 'climb' ? 'iris' : 'in', room === 'viva' ? { name: 'viva', short: false } : { name: room })
  }
  /** Bấm vào nhiệm vụ thì tới đúng chỗ làm được nhiệm vụ đó. */
  const doQuest = (g: Go) => {
    const next = nextLevel(save)
    if (g === 'learn') return next ? go(next.id) : goMap(0)
    if (g === 'fight' || g === 'newfight') return goMap(next ? stopOf((isLearned(save, next.id) ? next : knownLevels(save).at(-1) ?? next).id) : 0)
    if (g === 'viva') return show('in', { name: 'viva', short: true })
    open(g)
  }

  // Nút Back của điện thoại: đang đánh thì tạm dừng, đang ở trang con thì lùi một bước, ở trang Nhà thì ra khỏi game.
  const home = screen.name === 'title' || screen.name === 'signin' || screen.name === 'pick' || (screen.name === 'tab' && tab === 'home' && !sheet)
  const onBack = useRef(() => {})
  useEffect(() => {
    onBack.current = () => {
      if (sheet) return setSheet(null)
      if (screen.name === 'tab') return goTab('home')
      tapBack()
    }
  })
  const skip = useRef(false)
  useEffect(() => {
    const held = (history.state as { lgtm?: boolean } | null)?.lgtm
    if (!home && !held) history.pushState({ lgtm: true }, '')
    // Đang chờ lần lùi trước thì thôi: lùi hai lần liền là ra khỏi trang (bản dev chạy mỗi effect hai lần).
    else if (home && held && !skip.current) { skip.current = true; history.back() }
  })
  useEffect(() => {
    const onPop = () => {
      if (skip.current) { skip.current = false; return }
      const ask = new Event('lgtm-back', { cancelable: true })
      if (window.dispatchEvent(ask)) onBack.current()
      else history.pushState({ lgtm: true }, '')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const streak = () => { play('tap'); setSheet('streak') }
  const medals = () => { playMusic('menu'); setIntensity(1); show('in', { name: 'medals' }) }
  const shop = () => { play('coin'); goTab('shop') }
  const full = FULL.has(screen.name)
  const next = nextLevel(save)
  const mapAt = stop ?? (next ? stopOf(next.id) : 0)
  return (
    <>
      {screen.name === 'title' && (
        <button type="button" className="title" onClick={() => { unlockAudio(); askPersist(); play('stamp'); playMusic('menu'); setIntensity(1); show('iris', { name: cloud.on && !cloud.user && !cloud.pending ? 'signin' : save.settings.graphics ? 'tab' : 'pick' }); window.setTimeout(() => { void loadBattle(); if (save.settings.graphics) void loadEngine(save.settings.graphics) }, 1200) }}>
          <Town />
          <img className="title-logo" src={logo} alt="LGTM" />
          <span className="title-sub">Code trông ổn. Chạy được.<br />Và sai một cách im lặng.</span>
          <span className="title-say"><TuTin size={64} /><q>Chưa biết gì về web? Càng tốt! Em kể chuyện từ đầu nha.</q></span>
          <span className="title-tap">Chạm để bắt đầu</span>
        </button>
      )}
      {screen.name === 'signin' && <SignIn onDone={() => show('iris', { name: save.settings.graphics ? 'tab' : 'pick' })} />}
      {screen.name === 'pick' && <Pick onPick={(graphics) => { setSettings({ graphics }); void loadEngine(graphics); show('iris', { name: 'tab' }) }} />}
      {!full && screen.name !== 'title' && !(screen.name === 'tab' && tab === 'map') && <Town quiet />}
      {screen.name === 'tab' && (
        <>
          {tab === 'home' && <Home onEnter={go} onStop={goMap} onQuests={() => show('in', { name: 'quests' })} onGo={doQuest} onReview={(only) => startAmbush(only.length ? only : undefined)} onStreak={streak} onShop={shop} onRank={() => goTab('rank')} onMedals={() => { play('tap'); medals() }} onSettings={() => { play('tap'); setSheet('settings') }} />}
          {tab === 'map' && <WorldMap key={mapAt} start={mapAt} onAt={setSeen} onEnter={go} onStreak={streak} onShop={shop} />}
          {tab === 'rooms' && <Rooms onOpen={open} onEnter={go} onStreak={streak} onShop={shop} />}
          {tab === 'shop' && <Shop onStreak={streak} />}
          {tab === 'rank' && <Rank onStreak={streak} onShop={shop} />}
          <TabBar at={tab} dot={{ rank: affordable(save.wallet).count > 0, rooms: waiting(allMedals(save)).length > 0 }} onGo={goTab} />
        </>
      )}
      {screen.name === 'quests' && <QuestsPage onBack={tapBack} onGo={doQuest} />}
      {screen.name === 'viva' && <Viva short={screen.short} onBack={tapBack} onStudy={go} />}
      {screen.name === 'exam' && <Exam onBack={tapBack} onStudy={go} />}
      {screen.name === 'progress' && <Progress onBack={tapBack} onStudy={go} />}
      {screen.name === 'critique' && <Critique onBack={back} />}
      {screen.name === 'trip' && <TripRoom onBack={back} />}
      {screen.name === 'codex' && <Codex onBack={tapBack} />}
      {screen.name === 'medals' && <Hall onBack={tapBack} onEnter={go} />}
      {screen.name === 'battle' && (
        <Suspense fallback={<main className="battle battle-cinema" />}><BattleScreen key={`${screen.level.id}-${screen.attempt}`} level={screen.level} world={worldById(screen.level.world)} start={screen.start} trick={screen.trick} onLeave={back} onMedals={medals} onNext={go}
          onRetry={(start) => show('fade', { ...screen, start, attempt: screen.attempt + 1 })} /></Suspense>
      )}
      {screen.name === 'climb' && <Suspense fallback={<main className="battle battle-cinema" />}><Climb onLeave={back} /></Suspense>}
      {screen.name === 'listen' && (
        <Suspense fallback={<main className="battle battle-cinema" />}><Listen key={screen.attempt} level={screen.level} onLeave={back} onRetry={() => show('fade', { ...screen, attempt: screen.attempt + 1 })} /></Suspense>
      )}
      <Toasts quiet={full || screen.name === 'exam' || screen.name === 'title' || screen.name === 'signin' || screen.name === 'pick' || screen.name === 'medals'} onMedals={medals} />
      <Update quiet={full || screen.name === 'exam'} />
      {sheet === 'streak' && <StreakSheet onClose={() => setSheet(null)} />}
      {sheet === 'settings' && (
        <div className="sheet-back" onClick={() => setSheet(null)}>
          <div className="sheet" role="dialog" aria-label="Thiết lập" onClick={(e) => e.stopPropagation()}>
            <header><h2>Thiết lập</h2></header>
            <div className="sheet-body"><div className="name-row"><span>Tên của bạn</span><NameTag /></div><Account full /><SettingsPanel /></div>
            <footer><button type="button" className="go" autoFocus onClick={() => setSheet(null)}>Xong</button></footer>
          </div>
        </div>
      )}
    </>
  )
}

export function App() {
  return <StoreProvider><CloudProvider><WordProvider><Game /></WordProvider></CloudProvider></StoreProvider>
}
