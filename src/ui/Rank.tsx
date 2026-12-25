import { useEffect, useState } from 'react'
import { play } from '../audio'
import { useCloud } from '../cloud'
import { affordable, buyStar, nextTier, rankStars, ranked, starPrice, tierOf, TIERS, type Row } from '../engine/rank'
import { balance } from '../engine/wallet'
import { Account } from './Account'
import { Coin, Star } from './art'
import { Badge } from './Badge'
import { TopBar } from './bits'
import { NameTag } from './NameTag'
import { Roll } from './Roll'
import { useStore } from './store'

/** Xếp hạng: đổi xu lấy sao, sao sau đắt hơn sao trước. Nhiều sao đứng trên, bằng sao thì ai tới trước đứng trước. */
export function Rank({ onStreak, onShop }: { onStreak: () => void; onShop: () => void }) {
  const { save, update } = useStore()
  const cloud = useCloud()
  const [pop, setPop] = useState(0)
  const stars = rankStars(save.wallet)
  const tier = tierOf(stars)
  const up = nextTier(stars)
  const price = starPrice(stars + 1)
  const can = affordable(save.wallet)
  const buy = (count: number) => {
    let wallet = save.wallet
    for (let i = 0; i < count; i++) wallet = buyStar(wallet) ?? wallet
    const got = rankStars(wallet) - stars
    if (got === 0) return play('miss')
    play(tierOf(stars + got) === tier ? 'star' : 'win', 1)
    setPop((n) => n + 1)
    update((s) => ({ ...s, wallet }))
    void cloud.syncNow()
  }
  return (
    <main className="screen rank" style={{ '--c': tier.color } as React.CSSProperties}>
      <TopBar title="Xếp hạng" onStreak={onStreak} onShop={onShop} />
      <section className="rank-hero">
        <div className="rank-badge" key={pop}><Badge tier={tier} size={190} />{pop > 0 && <i className="rank-burst" aria-hidden />}</div>
        <NameTag />
        <h2>{tier.name}</h2>
        <p>{tier.say}</p>
        <p className="rank-stars"><Star on /><Roll value={stars} /><span>sao hạng</span></p>
        {up && (
          <div className="rank-next"><span className="stop-bar"><i style={{ transform: `scaleX(${(stars - tier.from) / (up.from - tier.from)})` }} /></span><small>Thêm {up.from - stars} sao nữa là <b>{up.name}</b></small></div>
        )}
        <div className="rank-buy">
          <button type="button" className="go" disabled={can.count === 0} onClick={() => buy(1)}><Star on />Mua 1 sao<em><Coin />{price}</em></button>
          {can.count > 1 && <button type="button" className="ghost" onClick={() => buy(can.count)}>Mua {can.count} sao<em><Coin />{can.cost}</em></button>}
          {can.count === 0 && <small>Còn thiếu {price - balance(save.wallet)} xu. Sao sau luôn đắt hơn sao trước một chút.</small>}
        </div>
      </section>
      {cloud.on && <Board />}
      <section className="rank-ladder">
        <h2>Các hạng</h2>
        <ol>{TIERS.map((t) => <li key={t.name} className={t === tier ? 'rank-at' : stars >= t.from ? '' : 'rank-later'} style={{ '--c': t.color } as React.CSSProperties}><Badge tier={t} size={86} dim={stars < t.from} /><b>{t.name}</b><small>{t.from === 0 ? 'Ai cũng có' : `Từ ${t.from} sao`}</small></li>)}</ol>
      </section>
    </main>
  )
}

function Board() {
  const { board, user, syncedAt } = useCloud()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!user) return
    let live = true
    board(syncedAt).then((r) => { if (live) { setRows(r); setFailed(false) } }).catch(() => live && setFailed(true))
    return () => { live = false }
  }, [board, user, syncedAt])
  if (!user) return <section className="rank-board"><h2>Bảng xếp hạng</h2><p className="viva-dim">Đăng nhập để so sao với người khác.</p><Account /></section>
  const list = ranked(rows ?? [])
  const at = list.findIndex((r) => r.id === user.uid)
  return (
    <section className="rank-board">
      <h2>Bảng xếp hạng{at >= 0 && <small>Bạn đứng thứ {at + 1}</small>}</h2>
      {failed ? <p className="viva-dim">{navigator.onLine ? 'Chưa tải được bảng, lát nữa quay lại nha.' : 'Đang không có mạng, có mạng lại thì bảng hiện ra.'}</p> : rows === null ? <ol aria-label="Đang tải">{[0, 1, 2, 3].map((i) => <li key={i} className="board-wait" />)}</ol> : (
        <ol>
          {list.slice(0, 50).map((r, i) => <li key={r.id} className={`${r.id === user.uid ? 'board-me' : ''} board-${i + 1}`} style={{ '--c': tierOf(r.stars).color, '--i': Math.min(i, 12) } as React.CSSProperties}><b>{i + 1}</b><Badge tier={tierOf(r.stars)} size={40} /><span>{r.name}<small>{tierOf(r.stars).name}</small></span><em><Star on />{r.stars}</em></li>)}
          {list.length === 0 && <p className="viva-dim">Chưa có ai. Mua một sao là bạn đứng đầu!</p>}
        </ol>
      )}
    </section>
  )
}
