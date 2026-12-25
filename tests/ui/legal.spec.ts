import { test, expect } from './fixtures';

test('G1: sources, terms and privacy pages are reachable from the footer and keep attribution', async ({ page }) => {
  await page.goto('/study');
  const legal = page.getByRole('navigation', { name: 'Thông tin pháp lý' });
  await legal.getByRole('link', { name: 'Nguồn và ghi công' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Nguồn và ghi công' })).toBeVisible();
  for (const name of ['KANJIDIC2', 'KanjiVG', 'CC BY-SA 4.0', 'CC BY-SA 3.0']) await expect(page.getByText(name).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const [link, title] of [['Điều khoản', 'Điều khoản sử dụng'], ['Riêng tư', 'Chính sách riêng tư']] as const) {
    await legal.getByRole('link', { name: link }).click();
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page).toHaveTitle(new RegExp(title));
  }
});
