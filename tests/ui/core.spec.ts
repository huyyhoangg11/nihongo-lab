import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';
test.beforeEach(async ({ request }) => { await request.post(`${mock}/test/reset`); });
test.afterEach(async ({ request }) => { await request.post(`${mock}/test/reset`); });

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/history/);
}
const startFirst = async (page: import('@playwright/test').Page) => {
  await page.getByRole('link', { name: 'Bộ bài', exact: true }).click();
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page).toHaveURL(/attempts/);
};

test('B5 draft: choices survive reload, errors are visible and retryable', async ({ page, request }, testInfo) => {
  await login(page);
  await startFirst(page);
  await expect(page.getByText('Lựa chọn được lưu nháp tự động.')).toBeVisible();
  await page.getByRole('radio').nth(2).check();
  await expect(page.getByText(/Đã lưu nháp/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio').nth(2)).toBeChecked();
  await expect(page.getByText('Đã chọn 1/10 câu', { exact: true })).toBeVisible();

  await request.post(`${mock}/test/mode`, { data: { mode: 'draft-error' } });
  await page.getByRole('radio').nth(5).check();
  await expect(page.getByText('Chưa lưu được nháp. Lựa chọn vẫn còn trên trang.')).toBeVisible();
  await expect(page.getByRole('radio').nth(5)).toBeChecked();
  await page.screenshot({ path: testInfo.outputPath('draft-error.png'), scale: 'css', caret: 'initial' });
  await request.post(`${mock}/test/mode`, { data: { mode: 'normal' } });
  await page.getByRole('button', { name: 'Thử lưu lại' }).click();
  await expect(page.getByText(/Đã lưu nháp/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio').nth(5)).toBeChecked();
  await expect(page.getByText('Đã chọn 2/10 câu', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Kết quả:/ })).toBeVisible();
});

test('B6 recover: neutral message, resend, rate limit, bad and good recovery links', async ({ page }, testInfo) => {
  await page.goto('/login');
  await page.getByRole('link', { name: 'Quên mật khẩu?' }).click();
  await expect(page).toHaveTitle('Khôi phục tài khoản | Nihongo Lab');
  await expect(page.getByRole('radio', { name: 'Quên mật khẩu' })).toBeChecked();
  await page.getByRole('textbox', { name: 'Email' }).fill('anyone@example.com');
  await page.getByRole('button', { name: 'Gửi email' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nếu email này có tài khoản' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('recover.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.getByRole('textbox', { name: 'Email' }).fill('slow@example.com');
  await page.getByRole('button', { name: 'Gửi email' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'quá nhanh' })).toBeVisible();

  await page.goto('/login/recover?mode=resend');
  await expect(page.getByRole('radio', { name: 'Gửi lại email xác nhận' })).toBeChecked();
  await page.getByRole('textbox', { name: 'Email' }).fill('new@example.com');
  await page.getByRole('button', { name: 'Gửi email' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'chưa xác nhận' })).toBeVisible();

  await page.goto('/login/reset');
  await expect(page.getByRole('alert').filter({ hasText: 'đã hết hạn' })).toBeVisible();
  await page.goto('/auth/confirm?token_hash=bad&type=recovery');
  await expect(page).toHaveURL(/login\?message=confirm-error/);
  await page.goto('/auth/confirm?token_hash=good&type=recovery');
  await expect(page).toHaveURL(/login\/reset/);
  await page.getByLabel('Mật khẩu mới').fill('short');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page.getByLabel('Mật khẩu mới')).toBeFocused();
  await page.getByLabel('Mật khẩu mới').fill('newpass12345');
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  await expect(page).toHaveURL(/history/);
  await page.goto('/auth/confirm?token_hash=good&type=bogus');
  await expect(page).toHaveURL(/confirm-error/);
});

test('B7 history paginates 20 per page with totals and graceful out-of-range', async ({ page, request }, testInfo) => {
  await login(page);
  await request.post(`${mock}/test/attempts`, { data: { count: 45 } });
  await page.goto('/history');
  await expect(page.getByRole('link', { name: /Xem kết quả/ })).toHaveCount(20);
  await expect(page.getByText('Trang 1/3')).toBeVisible();
  await expect(page.getByRole('link', { name: /Trang trước/ })).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('history-page1.png'), fullPage: true, scale: 'css', caret: 'initial' });
  await page.getByRole('link', { name: /Trang sau/ }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Trang 2/3')).toBeVisible();
  await page.getByRole('link', { name: /Trang sau/ }).click();
  await expect(page.getByRole('link', { name: /Xem kết quả/ })).toHaveCount(5);
  await expect(page.getByRole('link', { name: /Trang sau/ })).toHaveCount(0);
  await page.getByRole('link', { name: /Trang trước/ }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText('Trang 2/3')).toBeVisible();
  await page.getByRole('link', { name: /Trang trước/ }).click();
  await expect(page).toHaveURL(/\/history$/);
  await page.goto('/history?page=99');
  await expect(page.getByText('Trang này không còn lượt nào.')).toBeVisible();
  await page.goto('/history?page=abc');
  await expect(page.getByText('Trang 1/3')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('B8 trial: start without account, take a set, upgrade keeps the flow', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Làm thử không cần tài khoản' }).click();
  await page.getByRole('button', { name: 'Làm thử không cần tài khoản' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page).toHaveURL(/attempts/);
  await page.getByRole('radio').first().check();
  await expect(page.getByText(/Đã lưu nháp/)).toBeVisible();

  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tài khoản', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Bạn chưa có tài khoản' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('trial-account.png'), fullPage: true, scale: 'css', caret: 'initial' });
  await page.getByLabel('Tên hiển thị').fill('Người học');
  await page.getByLabel('Email', { exact: true }).fill('taken@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('abc12345');
  await page.getByRole('button', { name: 'Lưu tài khoản' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa lưu được tài khoản' })).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill('me@example.com');
  await page.getByRole('button', { name: 'Lưu tài khoản' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'kiểm tra email' })).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất và xóa lịch sử làm thử' }).click();
  await expect(page).toHaveURL(/login/);
});
