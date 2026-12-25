import type { Arena, MountOptions } from '../arena'
import { Arena3D } from './Arena3D'

/** Bản 3D bằng three.js. */
export function mount(parent: HTMLElement, options: MountOptions): { arena: Arena; ready: Promise<void> } {
  const stage = new Arena3D(parent, options)
  return {
    ready: stage.ready,
    arena: {
      scene: stage,
      play(fx, run, kind) {
        if (fx.type === 'ask' || fx.type === 'hit') stage.currentKind = kind
        stage.play(fx, run)
      },
      setTension: (v) => stage.setTension(v),
      previewOrder: (items) => stage.previewOrder(items),
      destroy: () => stage.destroy(),
    },
  }
}
