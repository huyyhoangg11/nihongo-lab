import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';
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
const shot = (page: Page, testInfo: { outputPath: (n: string) => string }, name: string) => page.screenshot({ path: testInfo.outputPath(name), fullPage: true, scale: 'css', caret: 'initial' });
async function openLesson(page: Page, level: string, name: RegExp) {
  await page.goto(`/study/${level}`);
  await page.getByRole('link', { name }).first().click();
}

test('D1/D2: kanji lesson lists characters; detail shows readings and steps through strokes', async ({ page }, testInfo) => {
  await openLesson(page, 'N5', /N5 — Kanji bài 1(?!\d)/);
  const list = page.getByRole('list', { name: 'Checklist kanji' });
  await expect(list.getByRole('listitem')).toHaveCount(10);
  await expect(page.getByText(/Kanji · 10 chữ|0\/10 chữ/).first()).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, testInfo, 'kanji-lesson.png');

  await list.getByRole('link', { name: /^日:/ }).click();
  await expect(page.getByRole('heading', { name: /日 · day/ })).toBeVisible();
  await expect(page.getByText('ニチ、ジツ', { exact: true })).toBeVisible();
  await expect(page.getByText('4 nét').first()).toBeVisible();
  const steps = page.getByRole('list', { name: 'Thứ tự các nét' });
  await expect(steps.getByRole('listitem')).toHaveCount(4);
  await expect(page.getByRole('status').filter({ hasText: 'Nét 4/4' })).toBeVisible();
  await page.getByRole('button', { name: '‹ Nét trước' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nét 3/4' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Chữ 日: hiển thị 3/4 nét' })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '‹ Nét trước' }).click();
  await expect(page.getByRole('button', { name: '‹ Nét trước' })).toBeDisabled();
  await page.getByRole('button', { name: 'Hiện đủ' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nét 4/4' })).toBeVisible();
  await expect(page.getByText(/KanjiVG/)).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, testInfo, 'kanji-detail.png');
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Học', exact: true })).toHaveAttribute('aria-current', 'location');
});

test('D2: kanji playback plays all strokes; reduced motion hides autoplay; unknown kanji is not found', async ({ page }) => {
  await page.goto('/kanji/%E6%97%A5');
  await page.getByRole('button', { name: 'Phát lại' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Nét 0/4' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Nét 4/4' })).toBeVisible({ timeout: 6000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nét sau ›' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Phát lại' })).toHaveCount(0);
  for (const path of ['/kanji/%E7%8A%87', '/kanji/ab']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible();
  }
});

test('D3: grammar lesson shows pattern, connection and examples; furigana line follows the toggle', async ({ page }, testInfo) => {
  await openLesson(page, 'N4', /N4 — Ngữ pháp bài 1/);
  const items = page.getByRole('list', { name: 'Checklist ngữ pháp' }).getByRole('listitem');
  await expect(items).toHaveCount(8);
  await expect(page.getByText('Điểm ngữ pháp', { exact: true })).toBeVisible();
  const first = items.first();
  await first.getByText('Cách dùng và ví dụ').click();
  await expect(first.getByText('Động từ thể た + ことがあります')).toBeVisible();
  await expect(first.getByRole('list', { name: 'Ví dụ' }).getByRole('listitem')).toHaveCount(2);
  await expect(first.getByText('富士山に登ったことがあります。')).toBeVisible();
  const reading = first.getByText('ふじさんにのぼったことがあります。');
  await expect(reading).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, testInfo, 'grammar-lesson.png');
  await page.getByRole('button', { name: /Furigana: Bật/ }).click();
  await expect(reading).toBeHidden();
  await expect(first.getByText('富士山に登ったことがあります。')).toBeVisible();
});

test('D6: furigana toggle hides ruby readings app-wide and is remembered after reload', async ({ page }) => {
  await openLesson(page, 'N5', /N5 — Từ vựng bài 1(?!\d)/);
  const rt = page.locator('ruby rt').first();
  await expect(rt).toBeVisible();
  const toggle = page.getByRole('button', { name: /Furigana/ });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(toggle).toContainText('Tắt');
  await expect(rt).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: /Furigana: Tắt/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('ruby rt').first()).toBeHidden();
  await page.goto('/search?q=school');
  await expect(page.getByRole('button', { name: /Furigana: Tắt/ })).toBeVisible();
  await page.getByRole('button', { name: /Furigana: Tắt/ }).click();
  await expect(page.getByRole('button', { name: /Furigana: Bật/ })).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('nl-furigana'));
});

test('D2: search returns kanji by character, meaning and kana reading', async ({ page }, testInfo) => {
  await page.goto('/search?q=%E3%81%AB%E3%81%A1');
  const kanji = page.getByRole('list', { name: 'Kết quả Kanji' });
  await expect(kanji.getByRole('link', { name: /日/ }).first()).toBeVisible();
  await expect(page.getByRole('list', { name: 'Kết quả từ vựng' })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, testInfo, 'search-kanji.png');
  await kanji.getByRole('link', { name: /日/ }).first().click();
  await expect(page).toHaveURL(/kanji\/%E6%97%A5|kanji\/日/);
  await page.goto('/search?q=sun');
  await expect(page.getByRole('list', { name: 'Kết quả Kanji' }).getByRole('link', { name: /日/ })).toBeVisible();
  await page.goto('/search?q=%E5%AD%A6%E6%A0%A1');
  await expect(page.getByRole('list', { name: 'Kết quả Kanji' }).getByRole('listitem')).toHaveCount(2);
});

test('D4: notes save per item, persist after reload, show on the review card, and require login', async ({ page }, testInfo) => {
  await page.goto('/kanji/%E6%97%A5');
  await expect(page.getByRole('link', { name: 'Đăng nhập' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lưu ghi chú' })).toHaveCount(0);
  await login(page);
  await page.goto('/kanji/%E6%97%A5');
  await page.waitForLoadState('networkidle');
  await page.getByText('Thêm ghi chú').click();
  await page.getByLabel('Ghi chú riêng cho mục này').fill('Mặt trời có 4 nét');
  await expect(page.getByLabel('Ghi chú riêng cho mục này')).toHaveValue('Mặt trời có 4 nét');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu ghi chú.' })).toBeVisible();
  await expect(page.getByLabel('Ghi chú riêng cho mục này')).toHaveValue('Mặt trời có 4 nét'); // không quay về giá trị cũ sau khi lưu
  await page.reload();
  await expect(page.getByLabel('Ghi chú riêng cho mục này')).toHaveValue('Mặt trời có 4 nét');
  await shot(page, testInfo, 'kanji-note.png');

  // Ghi chú hiện ở bài học và thẻ ôn.
  await page.getByRole('link', { name: /‹ N5 — Kanji bài 1/ }).click();
  await expect(page.getByText('Ghi chú của bạn').first()).toBeVisible();
  await page.getByRole('button', { name: 'Thêm bài vào hàng ôn' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã thêm 10 thẻ' })).toBeVisible();
  await page.goto('/review');
  for (let i = 0; i < 10; i++) {
    await page.getByRole('button', { name: /Hiện đáp án/ }).click();
    if (await page.getByText('Mặt trời có 4 nét').count()) break;
    await page.getByRole('button', { name: /^Lại/ }).click();
    await page.getByRole('button', { name: /Hiện đáp án/ }).waitFor();
    // Thẻ "Lại" quay về cuối lượt nên mỗi thẻ chỉ gặp một lần trước khi lặp.
  }
  await expect(page.getByText('Ghi chú: Mặt trời có 4 nét')).toBeVisible();
  await expect(page.getByText('Kanji', { exact: true })).toBeVisible();

  // Xóa ghi chú bằng cách lưu rỗng.
  await page.goto('/kanji/%E6%97%A5');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Ghi chú riêng cho mục này').fill('   ');
  await expect(page.getByLabel('Ghi chú riêng cho mục này')).toHaveValue('   ');
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã xóa ghi chú.' })).toBeVisible();
});

test('D5: progress page needs login, shows level × topic bars and updates after reviewing', async ({ page }, testInfo) => {
  await page.goto('/progress');
  await expect(page).toHaveURL(/login/);
  await login(page);
  await page.goto('/progress');
  await expect(page.getByRole('heading', { name: 'Tiến độ', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chưa có tiến độ' })).toBeVisible();
  const n5 = page.getByRole('list', { name: 'Tiến độ N5 theo chủ đề' });
  await expect(n5.getByText('0/716 từ · 0%')).toBeVisible();
  await expect(n5.getByText('0/79 chữ · 0%')).toBeVisible();
  await expect(n5.getByText('0/12 điểm · 0%')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Tiến độ N3 theo chủ đề' }).getByText('Ngữ pháp')).toHaveCount(0);
  await expect(page.getByText('Nộp một bài luyện tập để xem độ chính xác')).toBeVisible();

  await openLesson(page, 'N5', /N5 — Kanji bài 1(?!\d)/);
  await page.getByRole('button', { name: 'Thêm bài vào hàng ôn' }).click();
  await page.goto('/review');
  await page.getByRole('button', { name: /Hiện đáp án/ }).click();
  await page.getByRole('button', { name: /^Tốt/ }).click();
  await expect(page.getByText('Còn 9 thẻ trong lượt')).toBeVisible();
  await page.goto('/progress');
  await expect(page.getByRole('list', { name: 'Tiến độ N5 theo chủ đề' }).getByText('1/79 chữ · 1%')).toBeVisible();
  await expect(page.getByText('10 trong hàng ôn · 0 đã thuộc sâu')).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, testInfo, 'progress.png');
  await page.goto('/today');
  await page.getByRole('link', { name: /Xem tiến độ theo cấp độ và chủ đề/ }).click();
  await expect(page).toHaveURL(/progress/);
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hôm nay' })).toHaveAttribute('aria-current', 'location');
});
