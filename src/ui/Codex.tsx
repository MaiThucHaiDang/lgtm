import { useState } from 'react'
import { concepts } from '../content/concepts'
import { ConceptCard } from './ConceptCard'
import { useStore } from './store'

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd').toLowerCase()

export function Codex({ onBack }: { onBack: () => void }) {
  const { save } = useStore()
  const [find, setFind] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const known = (id: string) => save.seen.includes(id) || id in save.cards
  const list = concepts
    .filter((c) => plain([c.title, c.what, c.why, c.smell, c.id].join(' ')).length > 0 && plain(find).split(/\s+/).filter(Boolean).every((w) => plain([c.title, c.what, c.why, c.smell, c.id].join(' ')).includes(w)))
    .sort((a, b) => Number(known(b.id)) - Number(known(a.id)))
  return (
    <main className="codex">
      <header className="top">
        <button type="button" className="icon" aria-label="Quay lại" onClick={onBack}><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19" /></svg></button>
        <h1>Codex</h1>
        <span className="count">{concepts.filter((c) => known(c.id)).length}/{concepts.length} thẻ đã gặp</span>
      </header>
      <input className="find" type="search" placeholder="Tìm: 404, middleware, $1…" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Tìm trong Codex" />
      <div className="cards">
        {list.map((c) => <ConceptCard key={c.id} concept={c} card={save.cards[c.id]} open={open === c.id} onToggle={() => setOpen(open === c.id ? null : c.id)} />)}
        {list.length === 0 && <p className="empty">Không có thẻ nào khớp “{find}”. Thử từ khoá ngắn hơn.</p>}
      </div>
    </main>
  )
}
