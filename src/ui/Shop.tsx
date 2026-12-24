import { useState } from 'react'
import { play } from '../audio'
import { catalog } from '../content'
import { BAG_SIZE, items, lookOf, relics, RELIC_SLOTS, SLOTS, wearById, wears, type Wear, type WearSlot } from '../content/shop'
import type { ItemId, RelicId } from '../engine/battle'
import type { Save } from '../save'
import { Coin, TuTin } from './art'
import { Hero } from './Hero'
import { useStore } from './store'

type Tab = 'wear' | 'items' | 'relics'
const TABS: Record<Tab, string> = { wear: 'Trang phục', items: 'Đồ dùng', relics: 'Di vật' }

export const hasRelic = (save: Save, id: RelicId) => (save.levels[relics.find((r) => r.id === id)!.boss]?.wins ?? 0) > 0

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>

/** Tiệm Tự Tin: đổi tiền lấy đồ mặc cho vui và vài món đỡ tay. */
export function Shop({ onBack }: { onBack: () => void }) {
  const { save, update } = useStore()
  const [tab, setTab] = useState<Tab>('wear')
  const [slot, setSlot] = useState<WearSlot>('cloak')
  const [trying, setTrying] = useState<Wear | null>(null)
  const [say, setSay] = useState('Vào đi vào đi! Mặc thử thoải mái, chưa mua cũng không sao.')
  const owned = (w: Wear) => w.price === 0 || (save.owned ?? []).includes(w.id)
  const worn = (w: Wear) => (save.worn?.[w.slot] ?? `${w.slot}-0`) === w.id
  const look = lookOf(trying ? { ...save.worn, [trying.slot]: trying.id } : save.worn)

  const wear = (w: Wear) => {
    play('pick', 3)
    setTrying(null)
    setSay(`Hợp lắm! ${w.say}`)
    update((v) => ({ ...v, worn: { ...v.worn, [w.slot]: w.id } }))
  }
  const buy = (w: Wear) => {
    if (save.coins < w.price) { play('miss'); return setSay(`Còn thiếu ${w.price - save.coins} xu. Đánh thêm một trận là đủ!`) }
    play('coin')
    setTrying(null)
    setSay(`Của bạn đây! ${w.say}`)
    update((v) => ({ ...v, coins: v.coins - w.price, owned: [...(v.owned ?? []), w.id], worn: { ...v.worn, [w.slot]: w.id } }))
  }
  const buyItem = (id: ItemId, price: number) => {
    if (save.coins < price) { play('miss'); return setSay(`Còn thiếu ${price - save.coins} xu.`) }
    play('coin')
    setSay('Có thì mang theo, bí mới xài. Xài món nào thì trận đó nhiều nhất 2 sao nha.')
    update((v) => {
      const bag = v.bag ?? []
      return { ...v, coins: v.coins - price, items: { ...v.items, [id]: (v.items?.[id] ?? 0) + 1 }, bag: bag.length < BAG_SIZE && !bag.includes(id) ? [...bag, id] : bag }
    })
  }
  const carry = (id: ItemId) => {
    play('pick', 2)
    update((v) => {
      const bag = (v.bag ?? []).filter((x) => x !== id)
      return { ...v, bag: (v.bag ?? []).includes(id) ? bag : [...bag, id].slice(-BAG_SIZE) }
    })
  }
  const equip = (id: RelicId) => {
    play('pick', 5)
    update((v) => ({ ...v, relics: (v.relics ?? []).includes(id) ? [] : [id].slice(0, RELIC_SLOTS) }))
  }

  return (
    <main className="codex shop">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Tiệm Tự Tin</h1>
        <span className="purse"><Coin />{save.coins}</span>
      </header>
      <section className="shop-stage">
        <Hero look={look} />
        <p className="shop-say"><TuTin size={54} mood="happy" /><q>{trying ? trying.say : say}</q></p>
      </section>
      <nav className="shop-tabs">{(Object.keys(TABS) as Tab[]).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => { play('tap'); setTab(t); setTrying(null) }}>{TABS[t]}</button>)}</nav>

      {tab === 'wear' && (
        <>
          <nav className="shop-slots">{(Object.keys(SLOTS) as WearSlot[]).map((k) => <button key={k} type="button" className="token" aria-pressed={slot === k} onClick={() => { play('tap'); setSlot(k); setTrying(null) }}>{SLOTS[k]}</button>)}</nav>
          <ul className="shop-grid">
            {wears.filter((w) => w.slot === slot).map((w) => (
              <li key={w.id} className={worn(w) ? 'shop-worn' : ''}>
                <button type="button" className="shop-try" aria-pressed={trying?.id === w.id} onClick={() => { play('tap'); setTrying(w) }}><Hero look={lookOf({ ...save.worn, [w.slot]: w.id })} /><b>{w.name}</b></button>
                {worn(w) ? <span className="shop-on">Đang mặc</span> : owned(w) ? <button type="button" className="ghost" onClick={() => wear(w)}>Mặc</button> : <button type="button" className="ghost shop-buy" onClick={() => buy(w)}><Coin />{w.price}</button>}
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'items' && (
        <ul className="shop-list">
          {items.map((it) => {
            const n = save.items?.[it.id] ?? 0
            const on = n > 0 && (save.bag ?? []).includes(it.id)
            return (
              <li key={it.id}>
                <span className="shop-icon"><Icon d={it.icon} /></span>
                <p><b>{it.name}{n > 0 && ` ×${n}`}</b>{it.say}</p>
                <button type="button" className="ghost shop-buy" onClick={() => buyItem(it.id, it.price)}><Coin />{it.price}</button>
                {n > 0 && <button type="button" className="token" aria-pressed={on} onClick={() => carry(it.id)}>{on ? 'Đang mang' : 'Mang theo'}</button>}
              </li>
            )
          })}
          <li className="shop-note">Mang tối đa {BAG_SIZE} loại vào trận thật. Món nào không xài thì vẫn còn.</li>
        </ul>
      )}

      {tab === 'relics' && (
        <ul className="shop-list">
          {relics.map((r) => {
            const have = hasRelic(save, r.id)
            const on = (save.relics ?? []).includes(r.id)
            return (
              <li key={r.id} className={have ? '' : 'shop-locked'}>
                <span className="shop-icon shop-relic"><Icon d={r.icon} /></span>
                <p><b>{r.name}</b>{r.does}<small>{r.why}</small></p>
                {have ? <button type="button" className="token" aria-pressed={on} onClick={() => equip(r.id)}>{on ? 'Đang mang' : 'Mang theo'}</button> : <small className="shop-lock">Hạ {catalog.find((l) => l.id === r.boss)?.title ?? 'trùm'} để lấy</small>}
              </li>
            )
          })}
          <li className="shop-note">Di vật không mua được. Hạ trùm thế giới ở trận thật thì nó rơi ra. Mỗi lần mang một món.</li>
        </ul>
      )}
    </main>
  )
}

export const wearName = (id: string) => wearById.get(id)?.name ?? id
