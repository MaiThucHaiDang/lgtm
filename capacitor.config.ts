import type { CapacitorConfig } from '@capacitor/cli'
import { config as firebase } from './src/cloud/config.ts'

const config: CapacitorConfig = {
  appId: 'io.github.maithuchaidang.lgtm',
  appName: 'LGTM',
  webDir: 'dist',
  backgroundColor: '#070A14',
  android: { minWebViewVersion: 111 },
  // Chưa nối Firebase thì bỏ hẳn phần đăng nhập ra khỏi app: để lại mà thiếu cấu hình là app hỏng ngay lúc mở.
  includePlugins: ['@capacitor/app', ...(firebase ? ['@capacitor-firebase/authentication'] : [])],
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'DARK', initialViewportFitValueHint: 'cover' },
    // Phần native chỉ lo mở cửa sổ chọn tài khoản Google; giữ phiên đăng nhập là việc của Firebase bên web.
    FirebaseAuthentication: { skipNativeAuth: true, providers: ['google.com'] },
  },
}
export default config
