import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';

test.beforeEach(async ({ page, request }) => {
  await request.post(`${mock}/test/study-reset`, { data: {} });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page.getByRole('radio')).toHaveCount(40);
});
test.afterEach(async ({ request }) => { await request.post(`${mock}/test/study-reset`, { data: {} }); await request.post(`${mock}/test/reset`); });

async function openExplanation(page: Page, n: number) {
  await page.getByRole('button', { name: `Xem lời giải câu ${n}`, exact: true }).click();
  return page.getByRole('dialog', { name: `Lời giải câu ${n}`, exact: true });
}

test('E3: AI explanation exists only after submit, shows disclosure, caches and respects the per-minute limit', async ({ page }, testInfo) => {
  const quiz = await page.content();
  expect(quiz).not.toContain('Hỏi AI');
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Kết quả:/ })).toBeVisible();

  let dialog = await openExplanation(page, 1);
  await expect(dialog.getByText(/Google Gemini.*cải thiện sản phẩm/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Hỏi AI giải thích' }).click();
  const answer = dialog.getByTestId('ai-answer');
  await expect(answer).toContainText('Giải thích mẫu');
  await expect(answer).toContainText('Do AI tạo');
  await expect(answer).not.toContainText('đã lưu');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('ai-explain.png'), scale: 'css', caret: 'initial' });

  // Hỏi lại cùng câu: lấy từ cache, không tốn lượt.
  await dialog.getByRole('button', { name: 'Hỏi lại' }).click();
  await expect(dialog.getByTestId('ai-answer')).toContainText('đã lưu, không tốn lượt');
  await dialog.getByRole('button', { name: 'Đóng lời giải' }).click();

  // Hạn mức 3 lượt/phút/người: câu 2 và 3 dùng lượt, câu 4 bị chặn, câu 1 (cache) vẫn xem được.
  for (const n of [2, 3]) {
    dialog = await openExplanation(page, n);
    await dialog.getByRole('button', { name: 'Hỏi AI giải thích' }).click();
    await expect(dialog.getByTestId('ai-answer')).toBeVisible();
    await dialog.getByRole('button', { name: 'Đóng lời giải' }).click();
  }
  dialog = await openExplanation(page, 4);
  await dialog.getByRole('button', { name: 'Hỏi AI giải thích' }).click();
  await expect(dialog.getByRole('alert')).toContainText('hỏi AI hơi nhanh');
  await expect(dialog.getByTestId('ai-answer')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Đóng lời giải' }).click();
  dialog = await openExplanation(page, 1);
  await dialog.getByRole('button', { name: 'Hỏi AI giải thích' }).click();
  await expect(dialog.getByTestId('ai-answer')).toContainText('đã lưu');
});

test('E5/E6/E4: assistant panel corrects writing and saves/deletes private drafts', async ({ page }, testInfo) => {
  await page.goto('/study');
  const open = page.getByRole('button', { name: /Trợ lý AI/ }).first();
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Trợ lý AI' });
  await expect(dialog.getByRole('button', { name: 'Đóng trợ lý AI' })).toBeFocused();
  await expect(dialog.getByText(/Google Gemini.*cải thiện sản phẩm/).first()).toBeVisible();

  await dialog.getByLabel('Câu hoặc đoạn tiếng Nhật của bạn').fill('私は学校を行きます。');
  await dialog.getByRole('button', { name: 'Sửa bài' }).click();
  const result = dialog.getByTestId('ai-writing-result');
  await expect(result).toContainText('Bản đã sửa');
  await expect(result).toContainText('学校へ');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('ai-writing.png'), scale: 'css', caret: 'initial' });
  await dialog.getByLabel('Câu hoặc đoạn tiếng Nhật của bạn').fill('あ');
  await dialog.getByRole('button', { name: 'Sửa bài' }).click();
  await expect(dialog.getByRole('alert')).toContainText('từ 2 đến 400');

  await dialog.getByRole('button', { name: 'Tạo câu luyện' }).click();
  await expect(dialog.getByText('Chưa có bản nháp nào.')).toBeVisible();
  await dialog.getByLabel('Chủ đề').fill('trợ từ へ');
  await dialog.getByRole('button', { name: 'Tạo 3 câu nháp' }).click();
  const drafts = dialog.getByRole('list', { name: 'Bản nháp' });
  await expect(drafts.getByRole('listitem').first()).toContainText('N4 · trợ từ へ');
  await expect(drafts).toContainText('chưa kiểm duyệt');
  await drafts.getByText('Xem đáp án').first().click();
  await expect(drafts.getByText('へ chỉ phương hướng.').first()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ai-drafts.png'), scale: 'css', caret: 'initial' });
  await dialog.getByRole('button', { name: 'Xóa bản nháp trợ từ へ' }).click();
  await expect(dialog.getByText('Chưa có bản nháp nào.')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});
