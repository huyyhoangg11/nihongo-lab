import { test, expect } from './fixtures';

test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
});

test('history shows recent attempts and fits desktop and mobile', async ({ page }, testInfo) => {
  await page.goto('/history');
  await expect(page).toHaveURL(/login/);
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/history/);
  await expect(page.getByRole('heading', { name: 'Hành trình học tập' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Các lượt làm gần đây' }).or(page.getByText('Bắt đầu hành trình của bạn'))).toBeVisible();

  const widths = testInfo.project.name === 'desktop' ? [1440, 1280, 768, 767] : [390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width === 1440 || width === 390) {
      await page.screenshot({ path: testInfo.outputPath(`history-${width}.png`), fullPage: true, scale: 'css' });
    }
  }
});
