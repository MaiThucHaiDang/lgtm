import { useState } from 'react'
import { exportSave, importSave, type Settings } from '../save'
import { play } from '../audio'
import { APK, native } from '../native'
import { balance } from '../engine/wallet'
import { useStore } from './store'

const SWITCHES: [keyof Settings, string, string][] = [
  ['untimed', 'Không tính giờ', 'Đọc bao lâu cũng được. Không có chí mạng.'],
  ['bigText', 'Chữ to', 'Phóng to chữ và code.'],
  ['shake', 'Rung màn hình', 'Màn hình giật khi trúng đòn.'],
  ['vibrate', 'Rung điện thoại', 'Rung nhẹ khi ra đòn và dính đòn.'],
  ['calm', 'Giảm chuyển động', 'Bớt hạt, bớt loé sáng, đứng yên hơn.'],
]

export function SettingsPanel() {
  const { save, update, setSettings } = useStore()
  const [note, setNote] = useState('')
  const backup = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([exportSave(save)], { type: 'application/json' }))
    a.download = `lgtm-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    setNote('Đã tải file sao lưu về máy.')
  }
  const restore = async (file: File | undefined) => {
    if (!file) return
    const next = importSave(await file.text())
    if (!next) return setNote('File này không phải bản sao lưu của LGTM. Tiến độ vẫn giữ nguyên.')
    const count = Object.values(next.levels).filter((l) => l.learned || l.wins).length
    if (!window.confirm(`Bản sao lưu có ${count} màn đã học và ${balance(next.wallet)} xu. Thay cho tiến độ hiện tại?`)) return
    update(() => next)
    setNote('Đã khôi phục tiến độ.')
  }
  const { settings } = save
  const graphics = settings.graphics ?? '2d'
  return (
    <div className="settings">
      <div className="gfx"><b>Hình trong trận</b><div className="seg" data-at={graphics === '2d' ? 0 : 1}>{(['2d', '3d'] as const).map((g) => <button key={g} type="button" aria-pressed={graphics === g} onClick={() => { play('tap'); setSettings({ graphics: g }) }}>{g.toUpperCase()}</button>)}</div><small>{graphics === '3d' ? 'Boss có khối thật, bóng đổ, máy quay chuyển động. Máy yếu thì tự hạ độ nét.' : 'Tranh dựng sẵn, nhẹ máy, đỡ tốn pin.'}</small></div>
      {([['music', 'Nhạc nền'], ['sfx', 'Tiếng động']] as const).map(([key, label]) => (
        <label key={key} className="slider"><span>{label}</span>
          <input type="range" min="0" max="1" step="0.05" value={settings[key]} onChange={(e) => setSettings({ [key]: Number(e.target.value) })} onPointerUp={() => play('pick', 3)} />
        </label>
      ))}
      {SWITCHES.map(([key, label, note]) => (
        <label key={key} className="switch"><span><b>{label}</b><small>{note}</small></span>
          <input type="checkbox" role="switch" checked={settings[key] as boolean} onChange={(e) => { setSettings({ [key]: e.target.checked }); play('tap') }} />
        </label>
      ))}
      {!native && <div className="backup"><button type="button" className="token" onClick={backup}>Sao lưu tiến độ</button><label className="token">Khôi phục từ file<input type="file" accept="application/json,.json" hidden onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} /></label></div>}
      {!native && /Android/.test(navigator.userAgent) && <a className="token app-link" href={APK}>Tải app Android</a>}
      {note && <p className="settings-note" role="status">{note}</p>}
      <p className="settings-note">Giảm chuyển động, rung màn hình và không tính giờ áp dụng từ trận sau.</p>
    </div>
  )
}
