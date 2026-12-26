import { useEffect, useRef, useState } from 'react'
import type { Showcase } from '../arena3d/showcase'
import type { Look } from '../content/shop'
import { Hero } from './Hero'

/** Ô lớn trong Tiệm. Ai chọn 3D thì thấy người thật ba chiều, kéo ngang để xoay; đang tải hay máy không vẽ được thì là tranh 2D. */
export function HeroStage({ look, solid, calm }: { look: Look; solid: boolean; calm: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Showcase | null>(null)
  const [ready, setReady] = useState(false)
  const latest = useRef(look)
  useEffect(() => {
    latest.current = look
    void stage.current?.wear(look).then((on) => { if (on) setReady(true) }).catch(() => setReady(false))
  }, [look])
  useEffect(() => {
    if (!solid) return
    let alive = true
    void (async () => {
      const { Showcase } = await import('../arena3d/showcase')
      if (!alive) return
      stage.current = new Showcase(host.current!, calm)
      const on = await stage.current.wear(latest.current)
      if (alive && on) setReady(true)
    })().catch(() => { stage.current?.destroy(); stage.current = null })
    return () => { alive = false; stage.current?.destroy(); stage.current = null; setReady(false) }
  }, [solid, calm])
  const at = (e: React.PointerEvent) => {
    const r = host.current!.getBoundingClientRect()
    stage.current?.drag(((e.clientX - r.left) / r.width) * 2 - 1)
  }
  const hold = (on: boolean) => { if (stage.current) stage.current.held = on }
  return (
    <div className={`hero-stage ${ready ? 'hero-solid' : ''}`} onPointerDown={(e) => { hold(true); at(e) }} onPointerMove={(e) => { if (stage.current?.held) at(e) }} onPointerUp={() => hold(false)} onPointerLeave={() => hold(false)} onPointerCancel={() => hold(false)}>
      <Hero look={look} />
      {solid && <div ref={host} className="hero-canvas" />}
    </div>
  )
}
