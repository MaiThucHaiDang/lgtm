import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { setVolumes } from '../audio'
import { emptySave, loadSave, storeSave, type Save, type Settings } from '../save'

interface Store {
  save: Save
  update: (change: (s: Save) => Save) => void
  setSettings: (change: Partial<Settings>) => void
}

const StoreContext = createContext<Store | null>(null)
export const useStore = () => use(StoreContext)!

const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function StoreProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<Save | null>(null)
  const stored = useRef<Save | null>(null)

  useEffect(() => {
    void loadSave().then((s) => {
      stored.current = s
      setSave(s)
    })
  }, [])
  useEffect(() => {
    if (!save || save === stored.current) return
    stored.current = save
    void storeSave(save)
  }, [save])

  const update = useCallback((change: (s: Save) => Save) => setSave((s) => change(s ?? emptySave())), [])

  const settings = save?.settings
  useEffect(() => {
    if (!settings) return
    setVolumes(settings.music, settings.sfx)
    document.documentElement.classList.toggle('big-text', settings.bigText)
    document.documentElement.classList.toggle('calm', settings.calm || prefersCalm())
  }, [settings])

  const store = useMemo<Store | null>(
    () => save && { save, update, setSettings: (change) => update((s) => ({ ...s, settings: { ...s.settings, ...change } })) },
    [save, update],
  )
  return store && <StoreContext value={store}>{children}</StoreContext>
}

export const isCalm = (s: Settings) => s.calm || prefersCalm()
