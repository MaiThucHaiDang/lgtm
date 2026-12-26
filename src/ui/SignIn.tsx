import { useEffect } from 'react'
import { play } from '../audio'
import { useCloud } from '../cloud'
import { Account } from './Account'
import logo from './art/logo-word.webp'
import { TuTin } from './art'

const WHY = [
  ['M7 18A5 5 0 0 1 7 8A6 6 0 0 1 18.5 9.500A4.3 4.3 0 0 1 18 18ZM12 17V11M9.5 13.500L12 11L14.5 13.5', 'Đổi điện thoại hay cài lại app, tiến độ vẫn còn'],
  ['M4 5H15V15H4ZM8 19H20V9', 'Học trên máy tính, chơi tiếp trên điện thoại'],
  ['M7 4H17V9A5 5 0 0 1 7 9ZM7 6H4A3 3 0 0 0 7 10M17 6H20A3 3 0 0 1 17 10M12 14V18M8 20H16', 'Có tên trên bảng xếp hạng'],
] as const

/** Màn đăng nhập, hiện ngay sau màn tiêu đề khi chưa có tài khoản. Không bắt buộc: chơi luôn cũng được. */
export function SignIn({ onDone }: { onDone: () => void }) {
  const { user } = useCloud()
  useEffect(() => {
    if (!user) return
    play('win')
    const timer = window.setTimeout(onDone, 1100)
    return () => window.clearTimeout(timer)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- chỉ chạy một lần lúc vừa đăng nhập xong
  }, [user])
  return (
    <main className="screen signin">
      <section className="signin-card">
        <img src={logo} alt="LGTM" />
        {user ? <><TuTin size={84} mood="happy" /><h1>Chào bạn quay lại!</h1><p>Đang lấy tiến độ về…</p></> : (
          <>
            <h1>Đăng nhập để giữ tiến độ</h1>
            <ul>{WHY.map(([d, say]) => <li key={say}><svg viewBox="0 0 24 24" aria-hidden><path d={d} /></svg>{say}</li>)}</ul>
            <Account slim />
            <button type="button" className="ghost signin-skip" onClick={() => { play('tap'); onDone() }}>Để sau, vào chơi luôn</button>
            <small>Không đăng nhập vẫn chơi đủ mọi thứ. Muốn thì đăng nhập sau ở trang Nhà.</small>
          </>
        )}
      </section>
    </main>
  )
}
