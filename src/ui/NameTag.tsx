import { useState } from 'react'
import { play } from '../audio'
import { nickOf, NICK_MAX, useCloud } from '../cloud'
import { Icon } from './bits'
import { useStore } from './store'

const PEN = 'M4 20H8L19 9A2.8 2.8 0 0 0 15 5L4 16ZM13 7L17 11'

/** Tên của người chơi: chạm vào là đổi được, không cần đăng nhập. Để trống thì về tên mặc định. */
export function NameTag() {
  const { save, update } = useStore()
  const cloud = useCloud()
  const [draft, setDraft] = useState<string | null>(null)
  const name = nickOf(save, cloud.user?.uid ?? save.owner ?? save.device)
  if (draft === null) return <button type="button" className="name-tag" aria-label={`Tên của bạn là ${name}, chạm để đổi`} onClick={() => { play('tap'); setDraft(save.nick ?? '') }}><b>{name}</b><Icon d={PEN} /></button>
  const done = () => {
    const nick = draft.replace(/\s+/g, ' ').trim()
    play('pick', 3)
    update((s) => ({ ...s, nick }))
    setDraft(null)
    void cloud.syncNow()
  }
  return (
    <form className="name-edit" onSubmit={(e) => { e.preventDefault(); done() }} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null) }}>
      <input type="text" autoFocus aria-label="Tên của bạn" enterKeyHint="done" autoComplete="off" maxLength={NICK_MAX} value={draft} placeholder={name} onChange={(e) => setDraft(e.target.value)} />
      <button type="submit" className="go">Lưu</button>
    </form>
  )
}
