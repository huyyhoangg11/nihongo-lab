import { test, expect } from '@playwright/test';

test.skip(!process.env.PREVIEW_URL, 'Đặt PREVIEW_URL để chạy smoke test trên môi trường thật');

test('public pages respond and health is ok', async ({ page, request }) => {
  const health = await request.get('/api/health');
  expect(health.status(), 'DB phải truy cập được').toBe(200);
  expect(await health.json()).toMatchObject({ status: 'ok', db: true });
  for (const [path, heading] of [['/', /Bộ bài|Luyện/], ['/study', 'Học'], ['/sources', 'Nguồn và ghi công'], ['/terms', 'Điều khoản sử dụng'], ['/privacy', 'Chính sách riêng tư'], ['/community', 'Bộ đề cộng đồng'], ['/login', /Tài khoản|Đăng nhập/]] as const) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 }).first()).toContainText(heading);
  }
  expect((await page.goto('/khong-ton-tai'))?.status()).toBe(404);
  expect((await request.get('/manifest.webmanifest')).status()).toBe(200);
  await page.goto('/history');
  await expect(page).toHaveURL(/login/); // trang riêng tư cần đăng nhập
});

test('signed-in core flow: practise a set, submit, see results and the mistake book', async ({ page }) => {
  const email = process.env.SMOKE_EMAIL, password = process.env.SMOKE_PASSWORD;
  test.skip(!email || !password, 'Đặt SMOKE_EMAIL và SMOKE_PASSWORD (tài khoản thử riêng) để chạy luồng đăng nhập');
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email!);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page).toHaveURL(/\/attempts\//);
  expect(await page.content()).not.toContain('correct_option_id');
  await page.getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Kết quả:/ })).toBeVisible();
  for (const path of ['/today', '/history', '/progress', '/mistakes', '/my-sets']) {
    expect((await page.goto(path))?.status(), path).toBe(200);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  }
});
