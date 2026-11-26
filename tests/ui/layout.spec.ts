import { test, expect } from './fixtures';

test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } });
});

test('shared navigation stays accessible and clear of content on desktop/mobile', async ({ page }, testInfo) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Điều hướng chính' });
  await expect(navigation).toHaveCount(1);
  await expect(navigation.getByRole('link', { name: 'Bộ bài', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Bắt đầu / Tiếp tục' })).toHaveCount(3);

  for (const link of await navigation.getByRole('link').all()) {
    const box = await link.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: testInfo.outputPath('home-viewport.png'), scale: 'css', caret: 'initial' });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const navBox = await navigation.boundingBox();
  if (testInfo.project.name === 'mobile') {
    expect(navBox!.y + navBox!.height).toBeCloseTo(page.viewportSize()!.height, 0);
    const footerBox = await page.locator('footer').boundingBox();
    expect(footerBox!.y + footerBox!.height).toBeLessThanOrEqual(navBox!.y);
  } else {
    const content = await page.locator('#noi-dung').boundingBox();
    expect(navBox!.x + navBox!.width).toBeLessThanOrEqual(content!.x);
    const links = await navigation.getByRole('link').all();
    expect((await links[1].boundingBox())!.y).toBeGreaterThan((await links[0].boundingBox())!.y);
  }
  await page.screenshot({ path: testInfo.outputPath('home-scrolled.png'), scale: 'css', caret: 'initial' });

  await navigation.getByRole('link', { name: 'Tài khoản', exact: true }).click();
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Tài khoản', exact: true })).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('login-viewport.png'), scale: 'css', caret: 'initial' });

  await page.reload();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Đến nội dung chính', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#noi-dung')).toBeFocused();
});

test('reduced motion keeps navigation press still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/login');
  const account = page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tài khoản', exact: true });
  await account.hover();
  await page.mouse.down();
  await expect(account).toHaveCSS('transform', 'none');
  await page.mouse.up();
  await expect(page.getByRole('heading', { name: 'Tài khoản', exact: true })).toHaveCSS('animation-name', 'none');
});

test('navigation switches at 768px without covering content', async ({ page }, testInfo) => {
  await page.goto('/login');
  for (const width of [767, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });
    await expect(nav).toBeVisible();
    const box = (await nav.boundingBox())!;
    const content = (await page.locator('#noi-dung').boundingBox())!;
    if (width < 768) expect(box.y + box.height).toBeCloseTo(900, 0);
    else expect(box.x + box.width).toBeLessThanOrEqual(content.x);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`layout-${width}.png`), scale: 'css', caret: 'initial' });
  }
});
