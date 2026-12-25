import type { Graphics } from '../arena'
import { play } from '../audio'
import { useCloud } from '../cloud'
import { Account } from './Account'
import shot2 from './art/pick-2d.webp'
import shot3 from './art/pick-3d.webp'
import { NameTag } from './NameTag'

const KINDS = [
  { id: '3d', shot: shot3, name: '3D', say: 'Boss có khối thật, bóng đổ, máy quay bay theo từng đòn.', note: 'Đẹp nhất. Máy yếu thì tự hạ độ nét.' },
  { id: '2d', shot: shot2, name: '2D', say: 'Tranh dựng sẵn từng lớp, gọn gàng dễ nhìn.', note: 'Nhẹ máy, đỡ tốn pin.' },
] as const

/** Trước khi vào game lần đầu trên máy này: đăng nhập (không bắt buộc) rồi chọn kiểu hình. */
export function Pick({ onPick }: { onPick: (g: Graphics) => void }) {
  const { on, user } = useCloud()
  return (
    <main className="screen pick">
      <header><h1>Vào trận kiểu nào?</h1><p>Đổi lại lúc nào cũng được trong Thiết lập.</p></header>
      <div className="pick-list">
        {KINDS.map((k, i) => (
          <button key={k.id} type="button" className={`pick-card pick-${k.id}`} data-pick={k.id} style={{ '--i': i } as React.CSSProperties} onClick={() => { play('swing'); onPick(k.id) }}>
            <img src={k.shot} alt="" />
            <span><b>{k.name}</b><em>{k.say}</em><small>{k.note}</small></span>
          </button>
        ))}
      </div>
      <section className="pick-you">
        <div className="name-row"><span>Tên của bạn</span><NameTag /></div>
        {on && (user ? <p>Đã đăng nhập, tiến độ đang được lưu.</p> : <Account />)}
      </section>
    </main>
  )
}
