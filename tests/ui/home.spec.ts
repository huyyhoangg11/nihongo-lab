import { test, expect } from './fixtures';

test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
});

test('home list fits desktop, mobile and sidebar boundary', async ({ page }, testInfo) => {
  await page.goto('/');
  const list = page.getByRole('list', { name: 'Danh sách bộ bài N3' });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  const widths = testInfo.project.name === 'desktop' ? [1440, 1280, 768, 767] : [390];
  for (const width of widths) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const button of await list.getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(width >= 768 ? 240 : 0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    if (width === 1440 || width === 390) {
      await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true, scale: 'css', caret: 'initial' });
    }
  }
});

test('keyboard starts a set and pending prevents repeated submission', async ({ page }) => {
  await page.goto('/');
  const first = page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first();
  await expect(first).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Đến nội dung chính', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab'); // Link "Đến danh sách bộ bài".
  await page.keyboard.press('Tab'); // Link làm thử không cần tài khoản.
  await expect(page.getByRole('link', { name: 'Làm thử không cần tài khoản' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await expect(first).toHaveCSS('outline-style', 'solid');

  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/*', async route => {
    if (route.request().method() === 'POST' && route.request().headers()['next-action']) await gate;
    await route.continue();
  });
  try {
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Đang mở…' })).toBeDisabled();
    await expect(page.locator('form[aria-busy="true"]')).toHaveCount(1);
  } finally {
    release();
  }
  await expect(page).toHaveURL(/login/);
});
