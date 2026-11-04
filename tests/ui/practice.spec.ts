import { test, expect } from '@playwright/test';
test.beforeEach(async ({ request }) => { await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } }); });
test('list, demo disabled, no draft, responsive', async ({ page }, testInfo) => {
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
 await expect(page.getByText('Đang chuẩn bị câu hỏi · Chưa mở làm bài')).toBeVisible();
 await expect(page.getByText('[DEMO] N3 — Bản nháp')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({ path: testInfo.outputPath("list.png"), fullPage: true });
});
test('empty, error and retry',async({page,request})=>{
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'empty'}});await page.goto('/');await expect(page.getByText('Chưa có bộ N3 được xuất bản')).toBeVisible();
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'error'}});await page.reload();await expect(page.getByRole('alert').filter({hasText:'Chưa tải được bộ bài'})).toBeVisible();
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'normal'}});await page.getByRole('button',{name:'Thử lại'}).click();await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
});
test('login → start → answer → submit → result → history → logout',async({page})=>{
 await page.goto('/history');await expect(page).toHaveURL(/login/);
 await page.getByLabel('Email',{exact:true}).fill('test@example.com');await page.getByLabel('Mật khẩu',{exact:true}).fill('testpass123');
 await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();await expect(page).toHaveURL(/history/);
 await page.getByRole('link',{name:'Bộ bài',exact:true}).click();await page.getByRole('button',{name:'Bắt đầu / Tiếp tục'}).first().click();
 await expect(page.getByRole('radio')).toHaveCount(40);await expect(page.getByText('Đáp án:',{exact:false})).toHaveCount(0);
 await page.getByRole('radio').first().check();await page.getByRole('button',{name:'Nộp bài và xem kết quả'}).click();
 await expect(page.getByText(/^Kết quả:/)).toBeVisible();await expect(page.getByText(/^Đáp án:/)).toHaveCount(10);
 await page.reload();await expect(page.getByText(/^Kết quả:/)).toBeVisible();
 await page.getByRole('link',{name:'Lịch sử',exact:true}).click();await expect(page.getByRole('link',{name:/Xem kết quả/}).first()).toBeVisible();
 await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();await expect(page).toHaveURL(/login/);
});

test('loading shell while data is slow',async({page,request})=>{
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'slow'}});
 await page.goto('/',{waitUntil:'commit'});
 await expect(page.getByText('Đang tải bộ bài N3…')).toBeVisible();
 await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
});
