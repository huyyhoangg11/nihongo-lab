import { test, expect } from './fixtures';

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

test('answers, progress and accessible confirmation adapt across viewports', async ({ page }, testInfo) => {
  const width = testInfo.project.name === 'desktop' ? 1440 : 390;
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  const questions = page.getByRole('group');
  const first = questions.first().getByRole('radio');
  await first.first().focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
  await page.keyboard.press('ArrowDown');
  await expect(first.nth(1)).toBeChecked();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
  await expect(first.nth(1).locator('..')).toHaveCSS('background-color', 'rgb(251, 228, 227)');
  await questions.nth(1).getByRole('radio').first().check();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '2');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: testInfo.outputPath(`quiz-${width}.png`), scale: 'css', caret: 'initial' });

  const open = page.getByRole('button', { name: 'Nộp bài và xem kết quả', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Nộp bài luyện tập?' });
  const cancel = dialog.getByRole('button', { name: 'Quay lại làm bài' });
  const confirm = dialog.getByRole('button', { name: 'Xác nhận nộp bài', exact: true });
  await expect(cancel).toBeFocused();
  await expect(dialog.getByText('Còn 8 câu bỏ trống, sẽ được tính sai.')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancel).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(confirm).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cancel).toBeFocused();
  await page.locator('.nav-link').first().evaluate((link: HTMLElement) => link.focus());
  await expect(cancel).toBeFocused();
  await expect(page.locator('body')).toHaveCSS('overflow', 'hidden');
  await expect(dialog).toHaveCSS('transform', 'none');
  await page.screenshot({ path: testInfo.outputPath(`confirmation-${width}.png`), scale: 'css', caret: 'initial' });

  for (const resized of [767, 768, width]) {
    await page.setViewportSize({ width: resized, height: 900 });
    await expect(dialog).toHaveCSS('transform', 'none');
    const box = (await dialog.boundingBox())!;
    expect(box.x + box.width).toBeCloseTo(resized, 0);
    if (resized >= 768) {
      expect(box.x).toBeGreaterThanOrEqual(240);
      expect(box.y).toBeCloseTo(0, 0);
    } else expect(box.y + box.height).toBeCloseTo(900, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(dialog.getByText('Còn 8 câu bỏ trống, sẽ được tính sai.')).toBeVisible();
  }
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(open).toBeFocused();
  await expect(first.nth(1)).toBeChecked();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '2');
  await open.press('Enter');
  await cancel.click();
  await expect(open).toBeFocused();
  for (const question of await questions.all()) await question.getByRole('radio').first().check();
  await open.click();
  await expect(dialog.getByText('Bạn đã trả lời tất cả câu hỏi.')).toBeVisible();
  await cancel.click();
  await expect(page.getByText(/^Kết quả:/)).toHaveCount(0);
});

test('pending blocks duplicates; submission error preserves answers and can retry', async ({ page, request }) => {
  const first = page.locator('input[type="radio"]').first();
  await first.check();
  const selectedText = await first.locator('..').locator('[lang="ja"]').innerText();
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'submit-error' } });
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  const dialog = page.getByRole('dialog');
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let submissions = 0;
  await page.route('**/attempts/*', async route => {
    if (route.request().method() === 'POST') { submissions++; await gate; }
    await route.continue();
  });
  try {
    await dialog.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
    await expect(dialog.getByRole('button', { name: 'Đang chấm…', exact: true })).toBeDisabled();
    await expect(dialog.getByRole('button', { name: 'Quay lại làm bài' })).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeVisible();
    await expect(first).toBeDisabled();
  } finally { release(); }
  await expect(dialog.getByRole('alert')).toContainText('Chưa nộp được');
  expect(submissions).toBe(1);
  await dialog.getByRole('button', { name: 'Quay lại làm bài' }).click();
  await expect(first).toBeChecked();
  await expect(first).toBeEnabled();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  await dialog.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByText(/^Kết quả:/)).toBeVisible();
  await expect(page.getByText('Bạn chọn:').first()).toContainText(selectedText);
  expect(submissions).toBe(2);
});

test('blank submission requires confirmation and reduced motion has no slide', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Nộp bài và xem kết quả' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveCSS('animation-name', 'none');
  await expect(dialog.getByText('Còn 10 câu bỏ trống, sẽ được tính sai.')).toBeVisible();
  await expect(page.getByText(/^Kết quả:/)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Xác nhận nộp bài', exact: true }).click();
  await expect(page.getByText('Kết quả: 0/10', { exact: true })).toBeVisible();
});
