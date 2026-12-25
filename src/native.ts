import { Capacitor } from '@capacitor/core'

/** Đang chạy trong app Android (chứ không phải trang web). */
export const native = Capacitor.isNativePlatform()
/** Số bản, do CI điền lúc đóng gói app. */
const BUILD = Number(import.meta.env['VITE_BUILD'] ?? 0)

/** Nút Back của Android đi cùng một đường với nút Back của trình duyệt; ở trang Nhà thì thu app lại chứ không tắt. */
export async function wireBack(): Promise<void> {
  if (!native) return
  const { App } = await import('@capacitor/app')
  await App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else void App.minimizeApp() })
}

const REPO = 'MaiThucHaiDang/lgtm'
export const APK = `https://github.com/${REPO}/releases/latest/download/lgtm.apk`
/** App đã có bản mới trên GitHub chưa. Không có mạng thì coi như chưa. */
export async function newerApp(): Promise<boolean> {
  if (!native) return false
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    const { tag_name } = (await r.json()) as { tag_name?: string }
    return Number(tag_name?.replace(/\D/g, '')) > BUILD
  } catch {
    return false
  }
}
