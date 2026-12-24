import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { playMusic, setIntensity, suspendAudio, unlockAudio, play } from '../audio'
import { catalog, worldById } from '../content'
import { listenLevels, type ListenLevel } from '../content/english'
import type { Level } from '../content/schema'
import type { Start } from './BattleScreen'
import { askPersist } from '../save'
import { TuTin } from './art'
import logo from './art/logo-word.webp'
import { Codex } from './Codex'
import { SettingsPanel } from './Settings'
import { StoreProvider } from './store'
import { Tower } from './Tower'
import { Update } from './Update'
import { Critique } from './Critique'
import { Exam } from './Exam'
import { Progress } from './Progress'
import { Shop } from './Shop'
import { TripRoom } from './Trip'
import { Viva } from './Viva'
import { Town } from './Town'
import { WordProvider } from './Words'

// Phaser nặng nhất game: tải ngầm khi người chơi còn đang nhìn tháp.
const loadBattle = () => import('./BattleScreen').then((m) => ({ default: m.BattleScreen }))
const BattleScreen = lazy(loadBattle)
const Climb = lazy(() => import('./Climb').then((m) => ({ default: m.Climb })))
const Listen = lazy(() => import('./Listen').then((m) => ({ default: m.Listen })))

type Screen = { name: 'title' } | { name: 'tower' } | { name: 'codex' } | { name: 'viva'; short?: boolean } | { name: 'shop' } | { name: 'climb' } | { name: 'critique' } | { name: 'trip' } | { name: 'exam' } | { name: 'progress' } | { name: 'battle'; level: Level; start: Start; attempt: number } | { name: 'listen'; level: ListenLevel; attempt: number }

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'title' })
  const [settings, setSettings] = useState(false)

  useEffect(() => {
    const onHide = () => suspendAudio(document.hidden)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const toTower = useCallback(() => {
    playMusic('menu')
    setIntensity(1)
    setScreen({ name: 'tower' })
    void loadBattle()
  }, [])
  // Lỗi trong hàm bất đồng bộ thì React không thấy: ném lại lúc vẽ để màn cứu hộ bắt được.
  const [crash, setCrash] = useState<Error | null>(null)
  if (crash) throw crash
  const go = (id: string) => void enter(id).catch(setCrash)
  const enter = async (id: string) => {
    const english = listenLevels.find((l) => l.id === id)
    if (english) return setScreen({ name: 'listen', level: english, attempt: 0 })
    const level = await catalog.find((l) => l.id === id)!.load()
    setScreen({ name: 'battle', level, start: null, attempt: 0 })
  }

  return (
    <StoreProvider>
      <WordProvider>
      {screen.name === 'title' && (
        <button type="button" className="title" onClick={() => { unlockAudio(); askPersist(); play('stamp'); toTower() }}>
          <Town />
          <img className="title-logo" src={logo} alt="LGTM" />
          <span className="title-sub">Code trông ổn. Chạy được.<br />Và sai một cách im lặng.</span>
          <span className="title-say"><TuTin size={64} /><q>Chưa biết gì về web? Càng tốt! Em kể chuyện từ đầu nha.</q></span>
          <span className="title-tap">Chạm để bắt đầu</span>
        </button>
      )}
      {['tower', 'codex', 'viva', 'exam', 'progress', 'shop', 'climb', 'critique', 'trip'].includes(screen.name) && <Town quiet />}
      {screen.name === 'tower' && <Tower onFail={setCrash} onEnter={go} onCodex={() => { play('tap'); setScreen({ name: 'codex' }) }} onSettings={() => { play('tap'); setSettings(true) }} onViva={(short) => { play('tap'); setScreen({ name: 'viva', short }) }} onShop={() => { play('coin'); setScreen({ name: 'shop' }) }} onClimb={() => { play('swing'); setScreen({ name: 'climb' }) }} onTrip={() => { play('tap'); setScreen({ name: 'trip' }) }} onCritique={() => { play('tap'); setScreen({ name: 'critique' }) }} onExam={() => { play('tap'); setScreen({ name: 'exam' }) }} onProgress={() => { play('tap'); setScreen({ name: 'progress' }) }}
        onAmbush={(level) => setScreen({ name: 'battle', level, start: { mode: 'fight', at: 'minions' }, attempt: 0 })} />}
      {screen.name === 'viva' && <Viva short={screen.short} onBack={() => { play('tap'); setScreen({ name: 'tower' }) }} onStudy={go} />}
      {screen.name === 'exam' && <Exam onBack={() => { play('tap'); setScreen({ name: 'tower' }) }} onStudy={go} />}
      {screen.name === 'progress' && <Progress onBack={() => { play('tap'); setScreen({ name: 'tower' }) }} onStudy={go} />}
      {screen.name === 'shop' && <Shop onBack={() => { play('tap'); setScreen({ name: 'tower' }) }} />}
      {screen.name === 'critique' && <Critique onBack={() => setScreen({ name: 'tower' })} />}
      {screen.name === 'trip' && <TripRoom onBack={() => setScreen({ name: 'tower' })} />}
      {screen.name === 'codex' && <Codex onBack={() => { play('tap'); setScreen({ name: 'tower' }) }} />}
      {screen.name === 'battle' && (
        <Suspense fallback={<main className="battle battle-cinema" />}><BattleScreen key={screen.attempt} level={screen.level} world={worldById(screen.level.world)} start={screen.start} onLeave={toTower}
          onRetry={(start) => setScreen({ ...screen, start, attempt: screen.attempt + 1 })} /></Suspense>
      )}
      {screen.name === 'climb' && <Suspense fallback={<main className="battle battle-cinema" />}><Climb onLeave={toTower} /></Suspense>}
      {screen.name === 'listen' && (
        <Suspense fallback={<main className="battle battle-cinema" />}><Listen key={screen.attempt} level={screen.level} onLeave={toTower} onRetry={() => setScreen({ ...screen, attempt: screen.attempt + 1 })} /></Suspense>
      )}
      <Update quiet={screen.name === 'exam' || screen.name === 'climb' || screen.name === 'battle' || screen.name === 'listen'} />
      {settings && (
        <div className="sheet-back" onClick={() => setSettings(false)}>
          <div className="sheet" role="dialog" aria-label="Thiết lập" onClick={(e) => e.stopPropagation()}>
            <header><h2>Thiết lập</h2></header>
            <div className="sheet-body"><SettingsPanel /></div>
            <footer><button type="button" className="go" autoFocus onClick={() => setSettings(false)}>Xong</button></footer>
          </div>
        </div>
      )}
      </WordProvider>
    </StoreProvider>
  )
}
