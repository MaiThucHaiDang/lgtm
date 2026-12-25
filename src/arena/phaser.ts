import Phaser from 'phaser'
import { lookOf } from '../content/shop'
import { ArenaScene } from './ArenaScene'
import type { Arena, MountOptions } from './index'

/** Bản 2D bằng Phaser. Dựng đấu trường vào một thẻ div và giữ nó khớp kích thước, nét theo mật độ điểm ảnh của máy. */
export function mount(parent: HTMLElement, options: MountOptions): { arena: Arena; ready: Promise<void> } {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  let onReady = () => {}
  const ready = new Promise<void>((r) => (onReady = r))
  const scene = new ArenaScene({ ...options, look: options.look ?? lookOf(undefined), onReady })
  const size = () => ({ width: Math.max(1, Math.round(parent.clientWidth * dpr)), height: Math.max(1, Math.round(parent.clientHeight * dpr)) })
  const game = new Phaser.Game({
    type: Phaser.WEBGL,
    parent,
    scale: { mode: Phaser.Scale.NONE, ...size(), zoom: 1 / dpr, expandParent: false },
    backgroundColor: '#070A14',
    banner: false,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    render: { powerPreference: 'high-performance' },
    scene,
  })
  const observer = new ResizeObserver(() => {
    const { width, height } = size()
    if (width > 1 && height > 1 && game.isBooted) game.scale.resize(width, height)
  })
  observer.observe(parent)
  return {
    ready,
    arena: {
      scene,
      play(fx, run, kind) {
        if (fx.type === 'ask' || fx.type === 'hit') scene.currentKind = kind
        scene.play(fx, run)
      },
      setTension: (v) => scene.setTension(v),
      previewOrder: (items) => scene.previewOrder(items),
      destroy() {
        observer.disconnect()
        game.destroy(true)
      },
    },
  }
}
