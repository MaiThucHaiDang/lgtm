import { MAX_HEARTS, MINIONS_PER_BATTLE, type BattleState } from '../engine/battle'
import { Heart } from './art'

/** Lúc nào cũng nằm góc trên bên phải đấu trường: dừng lại, chỉnh cài đặt, hoặc thoát. */
export const MenuButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="icon menu-btn" aria-label="Cài đặt và thoát" onClick={onClick}><svg viewBox="0 0 24 24"><path d="M12 8.6A3.4 3.4 0 1 1 11.9 8.6ZM10.3 3H13.7L14.3 5.6L16.3 6.7L18.8 5.9L20.5 8.9L18.6 10.8V13.2L20.5 15.1L18.8 18.1L16.3 17.3L14.3 18.4L13.7 21H10.3L9.7 18.4L7.7 17.3L5.2 18.1L3.5 15.1L5.4 13.2V10.8L3.5 8.9L5.2 5.9L7.7 6.7L9.7 5.6Z" /></svg></button>
)

export function Hud({ s, onPause }: { s: BattleState; onPause: () => void }) {
  const { level } = s
  const boss = s.stage === 'boss'
  return (
    <div className="hud">
      <div className="hud-top">
        <div className="hearts" role="img" aria-label={`Còn ${s.hearts} trên ${MAX_HEARTS} tim`}>
          {Array.from({ length: MAX_HEARTS }, (_, i) => <Heart key={i} full={i < s.hearts} />)}
        </div>
      <div className="foe">
        <b>{boss ? level.title : 'Lính lác'}</b>
        <div className="hp" role="img" aria-label={boss ? `Máu boss ${s.hp} trên ${s.maxHp}` : `Lính thứ ${s.index + 1}`}>
          {boss
            ? level.phases.map((p, i) => (
                <span key={i} className="hp-seg" style={{ flex: p.hp }}>
                  <i style={{ transform: `scaleX(${i < s.index ? 0 : i > s.index ? 1 : s.hp / s.maxHp})` }} />
                </span>
              ))
            : Array.from({ length: MINIONS_PER_BATTLE }, (_, i) => <span key={i} className="hp-seg"><i style={{ transform: `scaleX(${i < s.index || (i === s.index && s.resolution) ? 0 : 1})` }} /></span>)}
        </div>
      </div>
        <MenuButton onClick={onPause} />
      </div>
      {s.combo >= 2 && <div className={`combo combo-${s.combo >= 10 ? 3 : s.combo >= 5 ? 2 : 1}`} key={s.combo}><b>{s.combo}</b><span>combo</span></div>}
    </div>
  )
}
