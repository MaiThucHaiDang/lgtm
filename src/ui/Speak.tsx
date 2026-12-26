import { useEffect, useState } from 'react'
import { play } from '../audio'
import { canRecord, type useVoiceNote } from './useVoiceNote'

type Note = ReturnType<typeof useVoiceNote>

/** Gắn vào `ref` của phần vừa đổi: hiện ra là cuộn trang về đầu, khỏi bỏ lỡ câu hỏi. */
export const toTop = (el: HTMLElement | null) => { void el?.closest('.codex')?.scrollTo({ top: 0 }) }

/** Đồng hồ lúc đang nói to. Hết giờ vẫn được nói nốt. */
export function SpeakClock({ seconds, say }: { seconds: number; say: string }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return <p className={`viva-clock ${left <= 10 ? 'viva-late' : ''}`}><b>{left}</b><span>{left === 0 ? 'Hết giờ, nhưng cứ nói nốt cho xong.' : say}</span></p>
}

/** Nút ghi âm lời mình. Máy không có micro thì không hiện gì. */
export function MicButton({ note, until }: { note: Note; /** Lúc nào thì bản ghi bị xoá. */ until: string }) {
  if (note.state === 'denied') return <p className="viva-dim">Máy chưa cho dùng micro. Nói chay cũng tốt y vậy!</p>
  if (!canRecord()) return null
  if (note.state === 'on') return <p className="viva-rec" role="status"><i aria-hidden />Đang ghi. Nói xong bấm nút dưới là dừng.</p>
  return <button type="button" className="ghost viva-mic" onClick={() => { play('tap'); void note.start() }}><svg viewBox="0 0 24 24" aria-hidden><path d="M12 3A3 3 0 0 1 15 6V11A3 3 0 0 1 9 11V6A3 3 0 0 1 12 3ZM5 11A7 7 0 0 0 19 11M12 18V21" /></svg><span>Ghi âm để nghe lại<small>Chỉ nằm trong máy, {until} là xoá</small></span></button>
}

export const Replay = ({ note }: { note: Note }) => (note.url ? <div className="viva-play"><b>Nghe lại lời bạn</b><audio controls controlsList="nodownload noplaybackrate" src={note.url} /></div> : null)
