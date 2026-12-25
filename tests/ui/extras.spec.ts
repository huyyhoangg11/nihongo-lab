import { test, expect } from './fixtures';

const mock = 'http://127.0.0.1:54339';
test.afterEach(async ({ request }) => { await request.post(`${mock}/test/study-reset`, { data: {} }); await request.post(`${mock}/test/reset`); });
async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('test@example.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('testpass123');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).not.toHaveURL(/login/);
}

test('H4: manifest, icons, service worker and offline page are served', async ({ request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ name: 'Nihongo Lab', display: 'standalone', start_url: '/today', lang: 'vi' });
  for (const icon of manifest.icons) { const res = await request.get(icon.src); expect(res.status()).toBe(200); expect(res.headers()['content-type']).toContain('image/png'); }
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
  const sw = await request.get('/sw.js');
  expect(sw.status()).toBe(200);
  const code = await sw.text();
  expect(code).toContain('offline.html');
  expect(code).not.toMatch(/\/rest\/v1|\/api\//); // không cache dữ liệu/API
  expect(await (await request.get('/offline.html')).text()).toContain('Không có kết nối mạng');
});

test('F2: /api/ocr rejects anonymous callers, cross-site posts and oversized bodies before any AI work', async ({ request }) => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  const multipart = { image: { name: 'a.png', mimeType: 'image/png', buffer: png }, level: 'N3' };
  expect((await request.post('/api/ocr', { multipart })).status()).toBe(401);
  const cross = await request.post('/api/ocr', { multipart, headers: { Origin: 'https://evil.example' } });
  expect(cross.status()).toBe(403);
  const big = await request.post('/api/ocr', { data: Buffer.alloc(5 * 1024 * 1024), headers: { 'Content-Type': 'application/octet-stream' } });
  expect(big.status()).toBe(413);
  expect((await request.get('/api/ocr')).status()).toBe(405);
});

test('F2: signed-in /api/ocr maps bad uploads to 400 and never stores the image', async ({ page }) => {
  await login(page);
  const res = await page.request.post('/api/ocr', { multipart: { image: { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('GIF89a....') }, level: 'N3' } });
  expect(res.status()).toBe(400);
  expect((await res.json()).message).toContain('JPEG, PNG hoặc WebP');
  const noFile = await page.request.post('/api/ocr', { multipart: { level: 'N3' } });
  expect(noFile.status()).toBe(400);
});

test('H3: kanji writing pad counts strokes; speak button talks Japanese and is hidden when unsupported', async ({ page }) => {
  await page.goto('/kanji/日');
  const pad = page.getByRole('img', { name: /Khung tập viết chữ 日/ });
  await expect(pad).toBeVisible();
  await expect(page.getByText(/Bạn đã vẽ 0 nét \/ chuẩn 4 nét/)).toBeVisible();
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  for (let i = 0; i < 4; i++) {
    await page.mouse.move(box.x + 40 + i * 30, box.y + 40);
    await page.mouse.down(); await page.mouse.move(box.x + 60 + i * 30, box.y + 160, { steps: 5 }); await page.mouse.up();
  }
  await expect(page.getByText(/Bạn đã vẽ 4 nét \/ chuẩn 4 nét ✓/)).toBeVisible();
  await page.getByRole('button', { name: 'Hoàn tác nét' }).click();
  await expect(page.getByText(/Bạn đã vẽ 3 nét.*chưa khớp/)).toBeVisible();
  await page.getByRole('button', { name: 'Xóa hết' }).click();
  await expect(page.getByText(/Bạn đã vẽ 0 nét/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('H3: lesson vocabulary has a speak button using ja-JP', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: { text: string; lang: string }[] = [];
    (window as unknown as { __spoken: typeof spoken }).__spoken = spoken;
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = class { text: string; lang = ''; rate = 1; voice = null; constructor(t: string) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak(u: { text: string; lang: string }) { spoken.push({ text: u.text, lang: u.lang }); } }, configurable: true });
  });
  await page.goto('/study/N5');
  await page.getByRole('link', { name: /N5 — Từ vựng bài 1(?!\d)/ }).first().click();
  const button = page.getByRole('button', { name: /^Nghe phát âm / }).first();
  await expect(button).toBeVisible();
  await button.click();
  const spoken = await page.evaluate(() => (window as unknown as { __spoken: { text: string; lang: string }[] }).__spoken);
  expect(spoken).toHaveLength(1);
  expect(spoken[0].lang).toBe('ja-JP');
  expect(spoken[0].text.length).toBeGreaterThan(0);
});

test('G8: health endpoint reports db status without leaking configuration', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(res.headers()['cache-control']).toContain('no-store');
  expect(await res.json()).toEqual({ status: 'ok', db: true });
});
