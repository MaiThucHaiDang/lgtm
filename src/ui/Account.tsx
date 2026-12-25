import { useEffect, useState } from 'react'
import { play } from '../audio'
import { nickOf, NICK_MAX, useCloud } from '../cloud'
import { useStore } from './store'

const SAY = { idle: '', busy: 'Đang đồng bộ…', ok: 'Đã lưu lên tài khoản Google', offline: 'Chưa có mạng. Cứ chơi, có mạng là tự lưu.' } as const

/** Đăng nhập Google, tên trên bảng xếp hạng, đồng bộ, đăng xuất, xoá tài khoản. */
export function Account({ full = false }: { full?: boolean }) {
  const { save, update } = useStore()
  const cloud = useCloud()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [sure, setSure] = useState(false)
  const { warm, user, on } = cloud
  // Tải sẵn thư viện: bấm nút là cửa sổ Google mở ngay, trình duyệt khỏi chặn.
  useEffect(() => { if (on && !user) warm() }, [on, user, warm])
  if (!on) return null
  const run = (job: () => Promise<void>, failed: string) => {
    play('tap')
    setBusy(true)
    setNote('')
    void job().catch((e: { code?: string; message?: string }) => {
      if (/popup-closed|cancell?ed/i.test(`${e.code} ${e.message}`)) return
      console.warn(e)
      setNote(failed)
    }).finally(() => setBusy(false))
  }
  if (!user) {
    return (
      <div className="account">
        <button type="button" className="google" disabled={busy} onClick={() => run(cloud.signIn, navigator.onLine ? 'Chưa đăng nhập được, thử lại nha.' : 'Đang không có mạng. Có mạng rồi đăng nhập nha.')}>
          <svg viewBox="0 0 48 48" aria-hidden><path fill="#4285F4" d="M45 24.5c0-1.6-.1-2.7-.4-4H24v7.6h12c-.2 2-1.6 5-4.500 7l6.900 5.400C42.600 36.700 45 31.200 45 24.500Z" /><path fill="#34A853" d="M24 46c6 0 11-2 14.500-5.400l-6.900-5.400C29.700 36.500 27.200 37.400 24 37.400c-5.800 0-10.800-3.900-12.500-9.200l-7.100 5.500C7.900 40.900 15.400 46 24 46Z" /><path fill="#FBBC05" d="M11.500 28.200A13.700 13.700 0 0 1 11.400 19.800L4.300 14.300a22 22 0 0 0 0 19.400Z" /><path fill="#EA4335" d="M24 10.600c4.100 0 6.900 1.800 8.500 3.300l6.200-6C34.900 4.200 30 2 24 2 15.400 2 7.900 7.100 4.300 14.300l7.200 5.500C13.200 14.500 18.200 10.600 24 10.600Z" /></svg>
          {busy ? 'Đang mở Google…' : 'Đăng nhập bằng Google'}
        </button>
        <small>Tiến độ, xu và trang phục đi theo bạn sang máy khác. Không đăng nhập thì vẫn chơi đủ.</small>
        {note && <p role="status">{note}</p>}
      </div>
    )
  }
  return (
    <div className="account">
      <label>Tên trên bảng xếp hạng
        <input type="text" maxLength={NICK_MAX} value={save.nick ?? ''} placeholder={nickOf({}, user.uid)} onChange={(e) => { const nick = e.target.value; update((s) => ({ ...s, nick })) }} onBlur={() => void cloud.syncNow()} />
      </label>
      <small>{user.email} · {SAY[cloud.sync]}</small>
      {full && (
        <div className="backup">
          <button type="button" className="token" disabled={busy || cloud.sync === 'busy'} onClick={() => run(cloud.syncNow, '')}>Đồng bộ ngay</button>
          <button type="button" className="token" disabled={busy} onClick={() => run(cloud.signOut, 'Chưa đăng xuất được.')}>Đăng xuất</button>
          <button type="button" className="token token-bad" disabled={busy} onClick={() => { if (sure) run(cloud.erase, 'Chưa xoá được, thử lại khi có mạng.'); setSure(!sure) }}>{sure ? 'Bấm lần nữa để xoá hẳn' : 'Xoá tài khoản'}</button>
        </div>
      )}
      {note && <p role="status">{note}</p>}
    </div>
  )
}
