import { defineConfig, devices } from '@playwright/test';
// G7: chạy luồng chính trên Preview/Production thật. Dùng: PREVIEW_URL=https://… npx playwright test -c playwright.preview.config.ts
// Preview có bảo vệ của Vercel: đặt PREVIEW_BYPASS_TOKEN (Protection Bypass for Automation) nếu cần.
const bypass = process.env.PREVIEW_BYPASS_TOKEN;
export default defineConfig({
  testDir: './tests/smoke', fullyParallel: false, workers: 1, retries: 1, timeout: 60_000,
  use: { baseURL: process.env.PREVIEW_URL, trace: 'retain-on-failure', extraHTTPHeaders: bypass ? { 'x-vercel-protection-bypass': bypass, 'x-vercel-set-bypass-cookie': 'true' } : undefined },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }, { name: 'mobile', use: { ...devices['Pixel 7'] } }],
});
