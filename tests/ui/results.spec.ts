import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

// Answer keys stay in the Node test runner, never imported by app/browser code.
const sets = JSON.parse(readFileSync('content/practice/n3-starter.json', 'utf8')) as {
  questions: { id: string; correct_option_id: string; explanation: string; options: { id: string; content: string }[] }[]
}[];
const questions = sets.flatMap(set => set.questions);

async function questionAt(page: Page, index: number) {
  const name = await page.getByRole('group').nth(index).getByRole('radio').first().getAttribute('name');
  return questions.find(question => `q_${question.id}` === name)!;
}

async function submit(page: Page) {
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Kết quả:/ })).toBeVisible();
}

test.beforeEach(async ({ page, request }) => {
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await expect(page.getByRole('radio')).toHaveCount(40);
});

test('mixed result opens the right explanation with focus, resize and scroll support', async ({ page }, testInfo) => {
  const response = await page.reload();
  const html = await response!.text();
  expect(html).not.toContain('correct_option_id');
  expect(html).not.toContain('"explanation"');
  await expect(page.getByRole('button', { name: /^Xem lời giải câu/ })).toHaveCount(0);
  const first = await questionAt(page, 0);
  const second = await questionAt(page, 1);
  expect(html).not.toContain(first.explanation);
  await page.locator(`input[value="${first.correct_option_id}"]`).check();
  const wrong = second.options.find(option => option.id !== second.correct_option_id)!;
  await page.locator(`input[value="${wrong.id}"]`).check();
  await submit(page);
  const score = page.getByRole('heading', { name: 'Kết quả: 1/10', exact: true });
  await expect(score).toHaveText('Kết quả: 1/10');
  await expect(page.getByRole('article', { name: 'Câu 1', exact: true })).toContainText('Đúng');
  await expect(page.getByRole('article', { name: 'Câu 2', exact: true })).toContainText('Sai');
  await expect(page.getByRole('article', { name: 'Câu 3', exact: true })).toContainText('Bỏ trống');
  await expect(page.getByRole('button', { name: /^Xem lời giải câu/ })).toHaveCount(10);
  await expect(page.getByText(/^Đáp án:/)).toHaveCount(0);

  const width = testInfo.project.name === 'desktop' ? 1440 : 390;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath(`results-${width}.png`), scale: 'css', caret: 'initial' });
  const trigger = page.getByRole('button', { name: 'Xem lời giải câu 2', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Lời giải câu 2', exact: true });
  const close = dialog.getByRole('button', { name: 'Đóng lời giải' });
  await expect(close).toBeFocused();
  await expect(dialog.getByText(/^Bạn chọn:/)).toContainText(wrong.content);
  await expect(dialog.getByText(/^Đáp án:/)).toContainText(second.options.find(option => option.id === second.correct_option_id)!.content);
  await expect(dialog.getByRole('region', { name: 'Giải thích' })).toContainText(second.explanation);
  // Focus xoay vòng giữa Đóng và Hỏi AI, không thoát ra nền.
  const askAi = dialog.getByRole('button', { name: 'Hỏi AI giải thích' });
  await page.keyboard.press('Tab'); await expect(askAi).toBeFocused();
  await page.keyboard.press('Tab'); await expect(close).toBeFocused();
  await page.keyboard.press('Shift+Tab'); await expect(askAi).toBeFocused();
  await page.keyboard.press('Shift+Tab'); await expect(close).toBeFocused();
  await page.locator('.nav-link').first().evaluate((link: HTMLElement) => link.focus());
  await expect(close).toBeFocused();
  await expect(dialog).toHaveCSS('transform', 'none');
  await page.screenshot({ path: testInfo.outputPath(`explanation-${width}.png`), scale: 'css', caret: 'initial' });
  for (const resized of [767, 768, width]) {
    await page.setViewportSize({ width: resized, height: 900 });
    await expect(dialog).toHaveCSS('transform', 'none');
    const box = (await dialog.boundingBox())!;
    expect(box.x + box.width).toBeCloseTo(resized, 0);
    if (resized >= 768) { expect(box.x).toBeGreaterThanOrEqual(240); expect(box.y).toBeCloseTo(0, 0); }
    else expect(box.y + box.height).toBeCloseTo(900, 0);
    await expect(dialog.getByRole('region', { name: 'Giải thích' })).toContainText(second.explanation);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width, height: 360 });
  await dialog.evaluate(node => node.scrollTo(0, node.scrollHeight));
  const closeBox = (await close.boundingBox())!;
  expect(closeBox.y).toBeGreaterThanOrEqual(0);
  expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(360);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Xem lời giải câu 1', exact: true }).click();
  const nextDialog = page.getByRole('dialog', { name: 'Lời giải câu 1', exact: true });
  await expect(nextDialog.getByRole('region', { name: 'Giải thích' })).toContainText(first.explanation);
  await expect(nextDialog.getByText(/^Bạn chọn:/)).toContainText(first.options.find(option => option.id === first.correct_option_id)!.content);
  await nextDialog.getByRole('button', { name: 'Đóng lời giải' }).click();
  await expect(page.getByRole('button', { name: 'Xem lời giải câu 1', exact: true })).toBeFocused();
});

test('blank result survives reload and history; loading, error and reduced motion', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await submit(page);
  const url = page.url();
  await expect(page.getByRole('heading', { name: 'Kết quả: 0/10' })).toHaveText('Kết quả: 0/10');
  await page.reload();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Xem lời giải câu 10', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Lời giải câu 10', exact: true });
  await expect(dialog).toHaveCSS('animation-name', 'none');
  await expect(dialog.getByText(/^Bạn chọn:/)).toHaveText('Bạn chọn: Bỏ trống');
  await dialog.getByRole('button', { name: 'Đóng lời giải' }).click();
  await page.getByRole('link', { name: 'Lịch sử', exact: true }).click();
  await page.locator(`a[href="${new URL(url).pathname}"]`).click();
  await expect(page.getByRole('heading', { name: 'Kết quả: 0/10' })).toHaveText('Kết quả: 0/10');
  await expect(page.getByRole('button', { name: /^Xem lời giải câu/ })).toHaveCount(10);
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'attempt-error' } });
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Không đọc được lượt làm này');
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByRole('heading', { name: 'Kết quả: 0/10' })).toBeVisible();
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'attempt-slow' } });
  await page.reload({ waitUntil: 'commit' });
  const loading = page.getByRole('status', { name: 'Đang tải lượt làm…' });
  await expect(loading).toBeVisible();
  await expect(loading.locator('.skeleton').first()).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('heading', { name: 'Kết quả: 0/10' })).toBeVisible();
  await expect(loading).toHaveCount(0);
});

test('full score is shown immediately with reduced motion and remains server supplied', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (let index = 0; index < 10; index++) {
    const question = await questionAt(page, index);
    await page.locator(`input[value="${question.correct_option_id}"]`).check();
  }
  await submit(page);
  await expect(page.getByRole('heading', { name: 'Kết quả: 10/10' })).toHaveText('Kết quả: 10/10');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Kết quả: 10/10' })).toHaveText('Kết quả: 10/10');
  await expect(page.getByRole('button', { name: /^Xem lời giải câu/ })).toHaveCount(10);
});
