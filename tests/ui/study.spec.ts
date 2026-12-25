import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';
const sets = JSON.parse(readFileSync('content/practice/n3-starter.json', 'utf8'));
const grammar = sets[0].questions;

test.beforeEach(async ({ request }) => { await request.post(`${mock}/test/study-reset`, { data: {} }); });
test.afterEach(async ({ request }) => { await request.post(`${mock}/test/study-reset`, { data: {} }); await request.post(`${mock}/test/reset`); });

async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/history/);
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const openFirstN5Lesson = async (page: Page) => {
  await page.goto('/study');
  await page.getByRole('link', { name: /JLPT N5/ }).click();
  await expect(page.getByRole('heading', { name: 'Bài học N5', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /N5 — Từ vựng bài 1(?!\d)/ }).click();
  await expect(page.getByRole('list', { name: 'Checklist từ vựng' }).getByRole('listitem')).toHaveCount(25);
};

test('C2/C6: anonymous browses level → lessons → checklist; login prompt replaces enroll', async ({ page }, testInfo) => {
  await page.goto('/study');
  const levels = page.getByRole('list', { name: 'Cấp độ JLPT' });
  await expect(levels.getByRole('listitem')).toHaveCount(5);
  await expect(levels.getByText('716 từ vựng')).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('study-levels.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.getByRole('link', { name: /JLPT N3/ }).click();
  const lessons = page.getByRole('list', { name: 'Bài học N3' });
  await expect(lessons.getByRole('listitem')).toHaveCount(122);
  await expect(lessons.getByText('Bộ luyện tập · 10 câu').first()).toBeVisible();
  expect(await noOverflow(page)).toBe(true);

  await openFirstN5Lesson(page);
  await expect(page.getByRole('link', { name: 'Đăng nhập để học bài này' })).toBeVisible();
  await expect(page.getByText('0/25 từ')).toBeVisible();
  await expect(page.getByText(/Nguồn: .*open-anki-jlpt-decks/)).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('lesson-anon.png'), fullPage: true, scale: 'css', caret: 'initial' });
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(nav.getByRole('link', { name: 'Học', exact: true })).toHaveAttribute('aria-current', 'location');
});

test('C2: practice lesson opens the set; unknown level/lesson show not-found', async ({ page }) => {
  await page.goto('/study/N3');
  await page.getByRole('link', { name: /Ngữ pháp nền tảng/ }).click();
  await expect(page.getByText('10 câu trắc nghiệm')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' })).toBeVisible();
  // Trang stream sau shell nên mã HTTP có thể là 200; kiểm nội dung not-found.
  for (const path of ['/study/N9', '/lessons/not-a-uuid', '/lessons/00000000-0000-4000-8000-000000000000']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  }
});

test('C7: search by kanji, kana and meaning; empty, no hit and error states', async ({ page, request }, testInfo) => {
  await page.goto('/search');
  await expect(page.getByText('Nhập từ cần tìm')).toBeVisible();
  const box = page.getByRole('searchbox', { name: 'Từ cần tìm' });
  await box.fill('学校');
  await page.getByRole('button', { name: 'Tìm', exact: true }).click();
  await expect(page).toHaveURL(/q=/);
  const hits = page.getByRole('region', { name: 'Kết quả tra cứu' });
  await expect(hits.getByRole('link').first()).toContainText('学校');
  await expect(box).toHaveValue('学校');
  await page.screenshot({ path: testInfo.outputPath('search-kanji.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.goto('/search?q=がっこう');
  await expect(hits.getByRole('link', { name: /^学校 がっこう/ })).toBeVisible();
  await page.goto('/search?q=school');
  await expect(hits.getByRole('link').first()).toBeVisible();
  await page.goto('/search?q=_');
  await expect(page.getByText('Không thấy “_”')).toBeVisible();
  await hits.getByRole('link').count();

  await page.goto('/search?q=学校');
  await hits.getByRole('link').first().click();
  await expect(page).toHaveURL(/lessons\//);

  await request.post(`${mock}/test/mode`, { data: { mode: 'study-error' } });
  await page.goto('/search?q=学校');
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa tra cứu được' })).toBeVisible();
  await request.post(`${mock}/test/mode`, { data: { mode: 'normal' } });
  await page.getByRole('link', { name: 'Thử tải lại' }).click();
  await expect(hits.getByRole('link').first()).toContainText('学校');
});

test('C3/C5/C6: enroll a lesson, review with keyboard, goal and streak update', async ({ page }, testInfo) => {
  await login(page);
  await openFirstN5Lesson(page);
  await page.getByRole('button', { name: 'Thêm bài vào hàng ôn' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã thêm 25 thẻ vào hàng ôn' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ôn thẻ đến hạn' })).toBeVisible();

  await page.goto('/today');
  await expect(page.getByText('0 / 10 mục')).toBeVisible();
  await expect(page.getByRole('link', { name: /Thẻ từ vựng cần ôn/ })).toContainText('25');
  await page.screenshot({ path: testInfo.outputPath('today-before.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.getByRole('link', { name: /Thẻ từ vựng cần ôn/ }).click();
  await expect(page.getByText('Thẻ 1/20')).toBeVisible();
  const reveal = page.getByRole('button', { name: /Hiện đáp án/ });
  await expect(reveal).toBeFocused();
  await expect(page.getByRole('button', { name: /^Tốt/ })).toHaveCount(0); // chưa lật thì chưa chấm
  await page.screenshot({ path: testInfo.outputPath('review-front.png'), scale: 'css', caret: 'initial' });
  await reveal.click();
  await expect(page.getByRole('group', { name: 'Bạn nhớ thẻ này thế nào?' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('review-back.png'), scale: 'css', caret: 'initial' });

  // "Lại" đưa thẻ về cuối lượt: số thẻ còn lại không giảm.
  await page.getByRole('button', { name: /^Lại/ }).click();
  await expect(page.getByRole('button', { name: /Hiện đáp án/ })).toBeVisible();
  await expect(page.getByText('Còn 20 thẻ trong lượt')).toBeVisible();

  for (let i = 0; i < 20; i++) {
    await page.getByRole('button', { name: /Hiện đáp án/ }).click();
    await page.getByRole('button', { name: /^Dễ/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Xong lượt ôn!' })).toBeVisible();
  await expect(page.getByText(/Bạn đã ôn 20 thẻ. Còn 5 thẻ đến hạn nữa/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('review-done.png'), scale: 'css', caret: 'initial' });

  await page.getByRole('link', { name: 'Về trang Hôm nay' }).click();
  await expect(page.getByText('Bạn đã đạt mục tiêu hôm nay')).toBeVisible();
  await expect(page.getByText('🔥 1 ngày liên tiếp')).toBeVisible();
  await expect(page.getByRole('link', { name: /Thẻ từ vựng cần ôn/ })).toContainText('5');
  expect(await noOverflow(page)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('today-after.png'), fullPage: true, scale: 'css', caret: 'initial' });

  await page.getByLabel('Mục tiêu mỗi ngày').selectOption('30');
  await page.getByRole('button', { name: 'Lưu mục tiêu' }).click();
  await expect(page.getByText('20 / 30 mục')).toBeVisible();
  await page.goto('/study/N5');
  await expect(page.getByText('đã học 20').first()).toBeVisible();
  await page.getByRole('link', { name: /N5 — Từ vựng bài 1(?!\d)/ }).click();
  await expect(page.getByText('20/25 từ')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Thêm bài vào hàng ôn' })).toHaveCount(0);
});

test('C3: keyboard Space/1–3 drive the review and a failed save keeps the card', async ({ page, request }) => {
  await login(page);
  await openFirstN5Lesson(page);
  await page.getByRole('button', { name: 'Thêm bài vào hàng ôn' }).click();
  await page.goto('/review');
  await expect(page.getByRole('button', { name: /Hiện đáp án/ })).toBeFocused(); // đã hydrate
  await page.keyboard.press('Space');
  await expect(page.getByRole('group', { name: 'Bạn nhớ thẻ này thế nào?' })).toBeVisible();
  await request.post(`${mock}/test/mode`, { data: { mode: 'study-error' } });
  await page.keyboard.press('2');
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa lưu được kết quả' })).toBeVisible();
  await expect(page.getByText('Còn 20 thẻ trong lượt')).toBeVisible();
  await request.post(`${mock}/test/mode`, { data: { mode: 'normal' } });
  await page.keyboard.press('2');
  await expect(page.getByText('Còn 19 thẻ trong lượt')).toBeVisible();
});

test('C3: no due cards shows an empty state with next steps', async ({ page }) => {
  await login(page);
  await page.goto('/review');
  await expect(page.getByText('Chưa có thẻ nào đến hạn')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Học bài mới' })).toBeVisible();
});

test('C4: wrong answers from a submitted attempt enter the book and clear on correct reviews', async ({ page, request }, testInfo) => {
  await request.post(`${mock}/test/study-reset`, { data: { mistakes: 2 } });
  await login(page);
  await page.goto('/today');
  await expect(page.getByRole('link', { name: /Câu sai cần ôn/ })).toContainText('2');
  await page.getByRole('link', { name: /Câu sai cần ôn/ }).click();
  await expect(page.getByText('Câu 1/2')).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Giải thích');

  const answerCurrent = async (correct: boolean) => {
    const prompt = (await page.getByRole('heading', { level: 2 }).first().textContent())!.trim();
    const q = grammar.find((x: { prompt: string }) => x.prompt === prompt)!;
    const option = q.options.find((o: { id: string; content: string }) => (o.id === q.correct_option_id) === correct)!;
    await page.getByRole('button', { name: new RegExp(option.content.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) }).click();
    return q;
  };
  const q1 = await answerCurrent(false);
  await expect(page.getByText('Chưa đúng — câu này sẽ quay lại trong lượt ôn.')).toBeVisible();
  await expect(page.getByRole('main')).toContainText(q1.explanation);
  await expect(page.getByRole('button', { name: 'Câu tiếp theo' })).toBeFocused();
  await page.screenshot({ path: testInfo.outputPath('mistake-wrong.png'), scale: 'css', caret: 'initial' });
  await page.getByRole('button', { name: 'Câu tiếp theo' }).click();
  await answerCurrent(true);
  await expect(page.getByText(/^Chính xác/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('mistake-correct.png'), scale: 'css', caret: 'initial' });
  await page.getByRole('button', { name: 'Câu tiếp theo' }).click();
  await answerCurrent(true); // câu đã sai lúc đầu quay lại cuối lượt
  await page.getByRole('button', { name: 'Câu tiếp theo' }).click();
  await expect(page.getByRole('heading', { name: 'Đã ôn xong các câu đến hạn' })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
});

test('C4: empty book explains how mistakes get in; real submit feeds the book', async ({ page }) => {
  await login(page);
  await page.goto('/mistakes');
  await expect(page.getByText('Sổ lỗi sai đang trống')).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' }).first().click();
  await page.getByRole('radio').nth(0).check(); // chọn đáp án đầu của câu 1; sẽ đúng hoặc sai tùy đề
  const first = grammar[0];
  const wrongIndex = first.options.findIndex((o: { id: string }) => o.id !== first.correct_option_id);
  await page.getByRole('radio').nth(wrongIndex).check();
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await page.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByRole('heading', { name: /^Kết quả:/ })).toBeVisible();
  await page.goto('/mistakes');
  await expect(page.getByText('Câu 1/1')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 }).first()).toContainText(first.prompt.slice(0, 12));
});

test('study pages show errors with retry and require login for private pages', async ({ page, request }) => {
  await page.goto('/today');
  await expect(page).toHaveURL(/login/);
  await page.goto('/review');
  await expect(page).toHaveURL(/login/);
  await request.post(`${mock}/test/mode`, { data: { mode: 'study-error' } });
  await page.goto('/study');
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa tải được danh sách cấp độ' })).toBeVisible();
  await page.goto('/study/N5');
  await expect(page.getByRole('alert').filter({ hasText: 'Chưa tải được danh sách bài' })).toBeVisible();
  await request.post(`${mock}/test/mode`, { data: { mode: 'normal' } });
  await page.getByRole('link', { name: 'Thử tải lại' }).click();
  await expect(page.getByRole('list', { name: 'Bài học N5' })).toBeVisible();
});

test('navigation exposes six destinations at 390/767/768/1280 without overflow', async ({ page }, testInfo) => {
  await page.goto('/study');
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(nav.getByRole('link')).toHaveCount(6);
  const widths = testInfo.project.name === 'desktop' ? [768, 1280] : [390, 767];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    for (const link of await nav.getByRole('link').all()) {
      const box = (await link.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    expect(await noOverflow(page)).toBe(true);
  }
  await page.screenshot({ path: testInfo.outputPath('nav-six.png'), scale: 'css', caret: 'initial' });
});
