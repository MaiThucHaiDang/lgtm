import type { Medal, MedalTier } from '../save/medals'

const files = import.meta.glob<string>('../arena/art/medals/*.webp', { eager: true, query: '?url', import: 'default' })

/** Mặt kim loại đúc sẵn màu bạc, CSS nhuộm theo bậc. Bậc 0 thì đen thui. */
export function Disc({ art, tier }: { art: string; tier: MedalTier }) {
  return <i className={`disc disc-${tier}`} style={{ '--art': `url("${files[`../arena/art/medals/${art}.webp`]}")` } as React.CSSProperties} aria-hidden />
}

/** Một chiếc huy chương đủ dải băng. */
export function MedalPic({ medal, tier = medal.tier }: { medal: Pick<Medal, 'art' | 'ribbon' | 'tier'>; tier?: MedalTier }) {
  return (
    <span className={`medal ${tier ? '' : 'medal-off'}`} style={{ '--r1': medal.ribbon[0], '--r2': medal.ribbon[1] } as React.CSSProperties}>
      <i className="medal-ribbon" aria-hidden />
      <Disc art={medal.art} tier={tier} />
    </span>
  )
}
