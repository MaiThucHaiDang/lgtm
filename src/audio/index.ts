import { Mixer } from './mixer'
import { Music, type SongName } from './music'
import { sfx, type SfxName } from './sfx'
import { speak, warm, type Noise, type Speech } from './voice'

let mixer: Mixer | null = null
let music: Music | null = null
let volumes = { music: 0.7, sfx: 0.9 }

/** Trình duyệt chỉ cho phát tiếng sau lần chạm đầu tiên, nên mọi thứ khởi động từ đây. */
export function unlockAudio() {
  if (!mixer) {
    mixer = new Mixer()
    music = new Music(mixer)
    mixer.setVolumes(volumes.music, volumes.sfx)
  }
  void mixer.ctx.resume()
}

export const play = (name: SfxName, n?: number) => {
  if (mixer?.ctx.state === 'running') (sfx[name] as (m: Mixer, n?: number) => void)(mixer, n)
}
/** Đọc các tiếng thu sẵn. null khi máy chưa được phép phát tiếng. */
export const say = (clips: string[], o?: { gap?: number; slow?: boolean; noise?: Noise; seed?: number }): Promise<Speech> | null => (mixer ? speak(mixer, clips, o) : null)
export const warmVoices = (ids: string[]) => mixer && warm(mixer, ids)
export const isSfx = (name: string): name is SfxName => name in sfx
export const playMusic = (name: SongName) => music?.play(name)
export const setIntensity = (n: number) => {
  if (music) music.intensity = n
}
export function setVolumes(musicVolume: number, sfxVolume: number) {
  volumes = { music: musicVolume, sfx: sfxVolume }
  mixer?.setVolumes(musicVolume, sfxVolume)
}
/** Rời khỏi tab hay khoá màn hình thì im hẳn. */
export function suspendAudio(hidden: boolean) {
  if (mixer) void (hidden ? mixer.ctx.suspend() : mixer.ctx.resume())
}
export const buzz = (pattern: number | number[], on: boolean) => {
  if (on) navigator.vibrate?.(pattern)
}
