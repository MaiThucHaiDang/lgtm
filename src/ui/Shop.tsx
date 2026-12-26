import { useMemo, useState } from 'react'
import { play } from '../audio'
import { catalog } from '../content'
import { BAG_SIZE, bonusOf, items, lookOf, relics, RELIC_SLOTS, SLOTS, wears, type Wear, type WearSlot } from '../content/shop'
import type { ItemId, RelicId } from '../engine/battle'
import { balance, pay } from '../engine/wallet'
import { itemCount, type Save } from '../save'
import { Coin, TuTin } from './art'
import { Icon, TopBar } from './bits'
import { Hero } from './Hero'
import { HeroStage } from './HeroStage'
import { isCalm, useStore } from './store'

type Tab = 'wear' | 'items' | 'relics'
const TABS: Record<Tab, string> = { wear: 'Trang phục', items: 'Đồ dùng', relics: 'Di vật' }

export const hasRelic = (save: Save, id: RelicId) => (save.levels[relics.find((r) => r.id === id)!.boss]?.wins ?? 0) > 0

/** Tiệm Tự Tin: đổi tiền lấy đồ mặc cho vui và vài món đỡ tay. */
export function Shop({ onStreak }: { onStreak: () => void }) {
  const { save, update } = useStore()
  const [tab, setTab] = useState<Tab>('wear')
  const [slot, setSlot] = useState<WearSlot>('suit')
  const [trying, setTrying] = useState<Wear | null>(null)
  const [say, setSay] = useState('Vào đi vào đi! Mặc thử thoải mái, chưa mua cũng không sao.')
  const coins = balance(save.wallet)
  const bonus = bonusOf(save.worn)
  const owned = (w: Wear) => w.price === 0 || (save.owned ?? []).includes(w.id)
  const worn = (w: Wear) => (save.worn?.[w.slot] ?? `${w.slot}-0`) === w.id
  // Trọn bộ che hết món lẻ, nên xem món lẻ thì mặc thử trên áo thường.
  const dressed = (w: Wear) => lookOf({ ...save.worn, ...(w.slot === 'suit' ? {} : { suit: 'suit-0' }), [w.slot]: w.id })
  const covered = (w: Wear) => w.slot !== 'suit' && w.slot !== 'bolt' && (save.worn?.suit ?? 'suit-0') !== 'suit-0'
  const look = useMemo(() => lookOf(trying ? { ...save.worn, ...(trying.slot === 'suit' ? {} : { suit: 'suit-0' }), [trying.slot]: trying.id } : save.worn), [trying, save.worn])

  const wear = (w: Wear) => {
    play('pick', 3)
    setTrying(null)
    setSay(covered(w) ? 'Mặc rồi đó, mà trọn bộ đang che mất. Đổi trọn bộ về Áo Choàng Review là thấy.' : `Hợp lắm! ${w.say}`)
    update((v) => ({ ...v, worn: { ...v.worn, [w.slot]: w.id } }))
  }
  const short = (price: number) => { play('miss'); setSay(`Còn thiếu ${price - coins} xu. Làm thêm nhiệm vụ là đủ!`) }
  const buy = (w: Wear) => {
    const wallet = pay(save.wallet, `own:${w.id}`, w.price)
    if (!wallet) return short(w.price)
    play(w.price >= 1000 ? 'win' : 'coin')
    setTrying(null)
    setSay(`Của bạn đây! ${w.say}`)
    update((v) => ({ ...v, wallet, owned: [...(v.owned ?? []), w.id], worn: { ...v.worn, [w.slot]: w.id } }))
  }
  const buyItem = (id: ItemId, price: number) => {
    const wallet = pay(save.wallet, `item:${id}:${save.device}:${Date.now()}`, price)
    if (!wallet) return short(price)
    play('coin')
    setSay('Có thì mang theo, bí mới xài. Xài món nào thì trận đó nhiều nhất 2 sao nha.')
    update((v) => {
      const bag = v.bag ?? []
      return { ...v, wallet, bag: bag.length < BAG_SIZE && !bag.includes(id) ? [...bag, id] : bag }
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
    <main className="screen shop">
      <TopBar title="Tiệm Tự Tin" onStreak={onStreak} onShop={() => {}} />
      <section className="shop-stage">
        <HeroStage look={look} solid={save.settings.graphics === '3d'} calm={isCalm(save.settings)} />
        <div className="shop-side">
          <p className="shop-say"><TuTin size={54} mood="happy" /><q>{say}</q></p>
          {trying && !worn(trying) ? (
            <button type="button" className="go" onClick={() => (owned(trying) ? wear(trying) : buy(trying))}>{owned(trying) ? 'Mặc bộ này' : <><Coin />{trying.price.toLocaleString('vi-VN')}</>}</button>
          ) : <p className="shop-bonus">{bonus > 0 ? <>Đang được thêm <b>+{bonus}%</b> xu mọi phần thưởng</> : 'Đồ càng đẹp, xu nhận về càng nhiều'}</p>}
        </div>
      </section>
      <nav className="shop-tabs">{(Object.keys(TABS) as Tab[]).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => { play('tap'); setTab(t); setTrying(null) }}>{TABS[t]}</button>)}</nav>

      {tab === 'wear' && (
        <>
          <nav className="shop-slots">{(Object.keys(SLOTS) as WearSlot[]).map((k) => <button key={k} type="button" className="token" aria-pressed={slot === k} onClick={() => { play('tap'); setSlot(k); setTrying(null) }}>{SLOTS[k]}</button>)}</nav>
          <ul className={`shop-grid ${slot === 'suit' ? 'shop-suits' : ''}`} key={slot}>
            {wears.filter((w) => w.slot === slot).map((w, i) => (
              <li key={w.id} className={worn(w) ? 'shop-worn' : ''} style={{ '--i': i } as React.CSSProperties}>
                <button type="button" className="shop-try" aria-pressed={trying?.id === w.id} onClick={() => { play('tap'); setTrying(w); setSay(w.say) }}><Hero look={dressed(w)} /><b>{w.name}</b>{w.bonus > 0 && <em className="shop-plus">+{w.bonus}% xu</em>}</button>
                {worn(w) ? <span className="shop-on">Đang mặc</span> : owned(w) ? <button type="button" className="ghost" onClick={() => wear(w)}>Mặc</button> : <button type="button" className="ghost shop-buy" onClick={() => buy(w)}><Coin />{w.price.toLocaleString('vi-VN')}</button>}
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'items' && (
        <ul className="shop-list">
          {items.map((it) => {
            const n = itemCount(save, it.id)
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
