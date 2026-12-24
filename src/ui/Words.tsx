import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react'
import { play } from '../audio'
import { findTerms, type Term } from '../content/glossary'
import { TuTin } from './art'

interface Words { term: Term | null; show: (t: Term) => void }
const WordContext = createContext<Words>({ term: null, show: () => {} })
export const useWords = () => use(WordContext)

/** Giữ thẻ giải nghĩa đang mở. Trận đấu nhìn vào đây để dừng đồng hồ. */
export function WordProvider({ children }: { children: ReactNode }) {
  const [term, setTerm] = useState<Term | null>(null)
  const words = useMemo<Words>(() => ({ term, show: (t) => { play('hint'); setTerm(t) } }), [term])
  useEffect(() => {
    if (!term) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Enter') return
      e.preventDefault()
      e.stopImmediatePropagation()
      setTerm(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [term])
  return (
    <WordContext value={words}>
      {children}
      {term && (
        <div className="sheet-back word-back" onClick={() => setTerm(null)}>
          <div className="word" role="dialog" aria-label={`Nghĩa của ${term.word}`} onClick={(e) => e.stopPropagation()}>
            <header><TuTin mood="happy" size={58} /><h2>{term.word}</h2></header>
            <p>{term.says}</p>
            <button type="button" className="go" autoFocus onClick={() => { play('tap'); setTerm(null) }}>Hiểu rồi!</button>
          </div>
        </div>
      )}
    </WordContext>
  )
}

/** Dùng span thay vì button: button luôn là một khối, làm giãn dòng và rớt dòng ngay sau dấu ngoặc. */
function Tap({ term, show, children }: { term: Term; show: Words['show']; children: string }) {
  return (
    <span role="button" tabIndex={0} className="term" onClick={() => show(term)}
      onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); show(term) }}>{children}</span>
  )
}

/** Chữ thường, trong đó từ khó gạch chân và chạm vào được. */
export function Say({ children }: { children: string }) {
  const { show } = useWords()
  return findTerms(children).map((x, i) => (typeof x === 'string' ? x : <Tap key={i} term={x.term} show={show}>{x.text}</Tap>))
}
