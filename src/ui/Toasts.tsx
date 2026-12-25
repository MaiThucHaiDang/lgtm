import { useEffect } from 'react'
import { play } from '../audio'
import { Coin } from './art'
import { useStore } from './store'

/** Nhiệm vụ vừa xong thì trượt xuống từ trên, từng cái một. */
export function Toasts({ quiet }: { quiet: boolean }) {
  const { toasts, shiftToast } = useStore()
  const top = quiet ? undefined : toasts[0]
  useEffect(() => {
    if (!top) return
    play('star', 1)
    const timer = window.setTimeout(shiftToast, 2400)
    return () => window.clearTimeout(timer)
  }, [top, shiftToast])
  if (!top) return null
  const chest = top.label.startsWith('Rương')
  return (
    <button type="button" className={`toast ${chest ? 'toast-chest' : ''}`} key={`${top.label}${toasts.length}`} onClick={shiftToast} aria-live="polite">
      <svg viewBox="0 0 24 24" aria-hidden><path d={chest ? 'M4 10H20V20H4ZM4 10A8 6 0 0 1 20 10M12 10V14M10 12H14V15H10Z' : 'M5 12L10 17L19 7'} /></svg>
      <span><small>{chest ? 'Xong hết rồi!' : 'Nhiệm vụ xong'}</small><b>{top.label}</b></span><em><Coin />+{top.coins}</em>
    </button>
  )
}
