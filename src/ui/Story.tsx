import { useRef, useState } from 'react'
import { play } from '../audio'
import type { Chapter, World } from '../content/schema'
import { highlight } from './Code'
import { Friends } from './Friends'
import { Scene } from './Scene'
import { Say } from './Words'

/** Truyện tranh mở đầu mỗi chương: mỗi trang một ý, xem xong là đánh ngay. */
export function Story({ chapter, world, number, count, replay, onDone }: { chapter: Chapter; world: World['scene']; number: number; count: number; replay: boolean; onDone: () => void }) {
  const [page, setPage] = useState(0)
  const { scenes } = chapter
  const scene = scenes[page]!
  const last = page === scenes.length - 1
  const body = useRef<HTMLDivElement>(null)
  /** Còn code nằm khuất bên dưới thì cuộn xuống cho đọc hết, chưa sang trang. */
  const next = () => {
    const el = body.current
    if (el && el.scrollHeight - el.clientHeight - el.scrollTop > 24) {
      play('tap')
      el.scrollBy({ top: el.clientHeight * 0.8, behavior: 'smooth' })
    } else if (last) onDone()
    else turn(page + 1)
  }
  const turn = (to: number) => {
    play('tap')
    setPage(to)
  }
  return (
    <div className="story">
      <header>
        <span className="story-title"><small>Chương {number}/{count}{chapter.bridge && ' · Nối với code thật'}</small><b>{chapter.title}</b></span>
        <button type="button" className="link" onClick={onDone}>{replay ? 'Đóng' : 'Đánh luôn'}</button>
      </header>
      <div className={`story-page ${scene.code ? 'story-reading' : ''}`} key={page} ref={body}>
        <Scene pic={scene.pic} />
        <p className="story-text"><Say>{scene.text}</Say></p>
        {scene.code && (
          <ol className="story-code">
            {scene.code.map((c) => <li key={c.line}><code>{highlight(c.line)}</code><span>{c.say}</span></li>)}
          </ol>
        )}
        {number === 1 && page === 1 && !replay && <p className="story-tip">Mẹo: thấy chữ gạch chân thì chạm vào để xem nghĩa.</p>}
        {!scene.code && <Friends mood="story" scene={world} />}
      </div>
      <footer>
        <button type="button" className="ghost" disabled={page === 0} onClick={() => turn(page - 1)}>Lùi</button>
        <ol className="dots" aria-label={`Trang ${page + 1} trên ${scenes.length}`}>{scenes.map((_, i) => <li key={i} className={i <= page ? 'on' : ''} />)}</ol>
        <button type="button" className="go" autoFocus key={`go${page}`} onClick={next}>{last ? (replay ? 'Quay lại đánh' : 'Đánh thôi!') : 'Tiếp'}</button>
      </footer>
    </div>
  )
}
