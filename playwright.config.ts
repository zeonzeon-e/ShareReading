import { defineConfig, devices } from '@playwright/test';

const PORT = process.env.PORT || 3000;
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results/',
  timeout: 30 * 1000,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'html' : 'list',

  // 운영 빌드를 대상으로 검사한다. 먼저 `npm run build`가 필요하다 (`npm run verify:full`이 함께 실행)
  webServer: {
    command: 'npm start',
    url: baseURL,
    timeout: 60 * 1000,
    reuseExistingServer: !process.env.CI,
  },

  use: {
    baseURL,
    trace: 'retain-on-failure',
  },

  // 모바일 화면 기준 앱이므로 모바일 뷰포트로만 검사한다
  projects: [{ name: 'Mobile Chrome', use: { ...devices['Pixel 7'] } }],
});
