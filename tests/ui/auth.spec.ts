import { test, expect } from './fixtures';

test.beforeEach(async ({ request }) => { await request.post('http://127.0.0.1:54339/test/reset'); });
test.afterEach(async ({ request }) => { await request.post('http://127.0.0.1:54339/test/reset'); });

test('login form: segmented mode, password toggle, keyboard order, errors', async ({ page }, testInfo) => {
  if (testInfo.project.name === 'desktop') await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await expect(page).toHaveTitle('Tài khoản | Nihongo Lab');
  const mode = page.getByRole('group', { name: 'Chọn thao tác' });
  await expect(mode.getByRole('radio', { name: 'Đăng nhập' })).toBeChecked();
  await expect(page.getByLabel('Tên hiển thị')).toHaveCount(0);

  // Tab order: skip link → brand → nav → mode → email → password → show → submit.
  await page.getByLabel('Email', { exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Hiện mật khẩu' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeFocused();

  await page.getByLabel('Mật khẩu', { exact: true }).fill('abc12345');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(page.getByLabel('Mật khẩu', { exact: true })).toHaveAttribute('type', 'text');
  await expect(page.getByRole('button', { name: 'Ẩn mật khẩu' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByLabel('Email', { exact: true }).fill('nobody@example.com');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Đăng nhập thất bại' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('login-a6.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await expect(page.getByLabel('Email', { exact: true })).toHaveValue('nobody@example.com');
  await mode.getByRole('radio', { name: 'Đăng ký' }).check();
  await expect(page.getByLabel('Tên hiển thị')).toBeVisible();
  await page.getByLabel('Tên hiển thị').fill('Học viên');
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'kiểm tra email' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('signup-a6.png'), fullPage: true, scale: 'css', caret: 'initial' });
});

test('signed-in account panel, titles and sign out', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/history/);
  await expect(page).toHaveTitle('Lịch sử | Nihongo Lab');
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tài khoản', exact: true }).click();
  await expect(page.getByText('Đang đăng nhập')).toBeVisible();
  await expect(page.getByText('test@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('confirm link error is announced on login page', async ({ page }) => {
  await page.goto('/auth/confirm?token_hash=bad&type=email');
  await expect(page.getByRole('alert').filter({ hasText: 'Liên kết xác nhận không hợp lệ' })).toBeVisible();
});

test('quiz: digit shortcuts choose options without leaving the keyboard', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Bộ bài', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page).toHaveURL(/attempts/);
  const first = page.getByRole('radio').first();
  await first.focus();
  await page.keyboard.press('3');
  await expect(page.getByRole('radio').nth(2)).toBeChecked();
  await expect(page.getByText('Đã chọn 1/10 câu', { exact: true })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('radio').nth(0)).toBeChecked();
  await expect(page.getByText('Đã chọn 1/10 câu', { exact: true })).toBeVisible();
});
