import { play } from '../audio'

/** Hỏi lại trước khi bỏ bài đang làm dở. */
export function Leave({ title, say, stay, onStay, onLeave }: { title: string; say: string; stay: string; onStay: () => void; onLeave: () => void }) {
  return (
    <div className="sheet-back" onClick={onStay}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header><div><h2>{title}</h2><small>{say}</small></div></header>
        <footer>
          <button type="button" className="ghost" onClick={() => { play('tap'); onLeave() }}>Thoát</button>
          <button type="button" className="go" autoFocus onClick={() => { play('tap'); onStay() }}>{stay}</button>
        </footer>
      </div>
    </div>
  )
}
