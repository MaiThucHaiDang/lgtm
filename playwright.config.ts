import { defineConfig } from '@playwright/test'

const gpu = process.env['CI'] ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4199', serviceWorkers: 'block', launchOptions: { args: gpu }, trace: 'retain-on-failure' },
  projects: [
    { name: 'điện thoại', use: { viewport: { width: 360, height: 800 }, hasTouch: true } },
    { name: 'máy tính', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4199 --strictPort', url: 'http://localhost:4199', reuseExistingServer: !process.env['CI'] },
})
