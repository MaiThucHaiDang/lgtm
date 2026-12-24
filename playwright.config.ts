import { defineConfig } from '@playwright/test'

const ci = !!process.env['CI']
const gpu = ci ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']

export default defineConfig({
  testDir: 'tests/e2e',
  // Máy của GitHub vẽ 3D bằng CPU nên chậm hơn máy thật nhiều lần: cho thêm giờ, chạy từng bài một.
  timeout: ci ? 480_000 : 180_000,
  expect: { timeout: ci ? 25_000 : 5_000 },
  workers: ci ? 1 : undefined,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4199', serviceWorkers: 'block', launchOptions: { args: gpu }, trace: 'retain-on-failure' },
  projects: [
    { name: 'điện thoại', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'máy tính', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4199 --strictPort', url: 'http://localhost:4199', reuseExistingServer: !ci },
})
