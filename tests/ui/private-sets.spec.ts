import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);

test.beforeEach(async ({ page, request }) => {
  await request.post(`${mock}/test/study-reset`, { data: {} });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
});
test.afterEach(async ({ request }) => { await request.post(`${mock}/test/study-reset`, { data: {} }); await request.post(`${mock}/test/reset`); });
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('F: photo → draft → edit → private set → practise it; image validation and warnings', async ({ page }, testInfo) => {
  await page.goto('/ocr');
  const main = page.locator('main');
  await expect(main.getByText(/Google Gemini.*cải thiện sản phẩm/)).toBeVisible();
  await expect(main.getByText(/không được lưu trên máy chủ/)).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('ocr.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.getByLabel(/^Ảnh đề/).setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') });
  await page.getByRole('button', { name: 'Đọc ảnh và tạo bản nháp' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('JPEG, PNG hoặc WebP');

  await page.getByLabel(/^Ảnh đề/).setInputFiles({ name: 'de.png', mimeType: 'image/png', buffer: png });
  await page.locator('#ocr-level').selectOption('N4');
  await page.getByRole('button', { name: 'Đọc ảnh và tạo bản nháp' }).click();
  await expect(page).toHaveURL(/\/drafts\//);
  await expect(page.getByRole('heading', { name: 'Bản nháp câu hỏi' })).toBeVisible();
  await expect(page.getByText(/Đọc từ ảnh · N4/)).toBeVisible();

  await page.getByLabel('Nội dung').first().fill('編集した問題（　）');
  await page.getByLabel('Chọn lựa chọn 3 là đáp án đúng').first().check();
  await page.getByLabel('Lựa chọn 1 của câu 1').fill('');
  await page.getByRole('button', { name: 'Lưu nháp' }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('4 lựa chọn khác nhau');
  await page.getByLabel('Lựa chọn 1 của câu 1').fill('を');
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('draft-editor.png'), fullPage: true, scale: 'css', caret: 'initial' });
  await page.getByLabel('Tên bộ đề').fill('Đề N4 của tôi');
  await page.getByRole('button', { name: 'Lưu thành bộ đề' }).click();
  await expect(page).toHaveURL(/\/my-sets/);
  const item = page.getByRole('list', { name: 'Bộ đề riêng' }).getByRole('listitem').first();
  await expect(item).toContainText('Đề N4 của tôi');
  await expect(item).toContainText('Từ ảnh');
  await expect(item).toContainText('Riêng tư');
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('my-sets.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await item.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).click();
  await expect(page).toHaveURL(/\/attempts\//);
  await expect(page.getByRole('group', { name: 'Câu 1' }).getByText('編集した問題（　）')).toBeVisible();
  await expect(page.getByRole('radio')).toHaveCount(8); // 2 câu × 4 lựa chọn
  expect(await page.content()).not.toContain('correct_option_id');
});

test('H2/H1: link sharing, locked proposal for new accounts, community list stays empty', async ({ page, request }) => {
  await page.goto('/ocr');
  await page.getByLabel(/^Ảnh đề/).setInputFiles({ name: 'de.png', mimeType: 'image/png', buffer: png });
  await page.getByRole('button', { name: 'Đọc ảnh và tạo bản nháp' }).click();
  await expect(page).toHaveURL(/\/drafts\//);
  await page.getByRole('button', { name: 'Lưu thành bộ đề' }).click();
  await expect(page).toHaveURL(/\/my-sets/);
  const item = page.getByRole('list', { name: 'Bộ đề riêng' }).getByRole('listitem').first();
  await item.getByRole('button', { name: 'Chia sẻ bằng link' }).click();
  await expect(item.getByRole('button', { name: 'Tắt chia sẻ link' })).toBeVisible();
  await expect(item.getByRole('button', { name: 'Chép link' })).toBeVisible();
  await expect(item.getByRole('button', { name: 'Đề xuất công khai' })).toHaveAttribute('aria-disabled', 'true');
  await expect(item.getByText(/ít nhất 3 lượt luyện tập/)).toBeVisible();

  // Trang /sets/[id] của chính mình: có nút bắt đầu, không có form báo cáo.
  const id = await item.locator('input[name="set_id"]').inputValue();
  await page.goto(`/sets/${id}`);
  await expect(page.getByText('Bộ của bạn')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' })).toBeVisible();
  await expect(page.getByLabel('Báo cáo bộ đề này')).toHaveCount(0);
  await page.goto('/sets/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  await page.goto('/community');
  await expect(page.getByText('Chưa có bộ đề cộng đồng')).toBeVisible();
  await page.goto('/moderation');
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();

  await request.post(`${mock}/test/moderator`, { data: { on: true } });
  await page.goto('/moderation');
  await expect(page.getByText('Không có bộ nào chờ duyệt')).toBeVisible();
});
