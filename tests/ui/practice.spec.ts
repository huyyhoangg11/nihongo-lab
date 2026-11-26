import { test, expect } from './fixtures';
test.beforeEach(async ({ request }) => { await request.post('http://127.0.0.1:54339/test/mode', { data: { mode: 'normal' } }); });
test('list, demo disabled, no draft, responsive', async ({ page }, testInfo) => {
 await page.goto('/');
 await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
 await expect(page.getByText('Đang chuẩn bị câu hỏi · Chưa mở làm bài')).toBeVisible();
 await expect(page.getByText('[DEMO] N3 — Bản nháp')).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({ path: testInfo.outputPath("list.png"), fullPage: true, scale: 'css', caret: 'initial' });
});
test('empty, error and retry',async({page,request},testInfo)=>{
 if(testInfo.project.name==='desktop')await page.setViewportSize({width:1440,height:900});
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'empty'}});await page.goto('/');await expect(page.getByText('Chưa có bộ N3 được xuất bản')).toBeVisible();
 await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(0);
 await page.screenshot({path:testInfo.outputPath('home-empty.png'),fullPage:true,scale:'css',caret:'initial'});
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'error'}});await page.reload();await expect(page.getByRole('alert').filter({hasText:'Chưa tải được bộ bài'})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('home-error.png'),fullPage:true,scale:'css',caret:'initial'});
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'normal'}});await page.getByRole('button',{name:'Thử lại'}).click();await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
});
test('login → start → answer → submit → result → history → logout',async({page},testInfo)=>{
 await page.goto('/history');await expect(page).toHaveURL(/login/);
 await page.getByLabel('Email',{exact:true}).fill('test@example.com');await page.getByLabel('Mật khẩu',{exact:true}).fill('testpass123');
 await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();await expect(page).toHaveURL(/history/);
 await expect(page.getByRole('heading',{name:'Lịch sử của tôi',exact:true})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('history-viewport.png'),scale:'css',caret:'initial'});
 await page.getByRole('link',{name:'Bộ bài',exact:true}).click();await page.getByRole('button',{name:'Bắt đầu / Tiếp tục'}).first().click();
 await expect(page.getByRole('radio')).toHaveCount(40);await expect(page.getByText('Đáp án:',{exact:false})).toHaveCount(0);
 await expect(page.getByRole('navigation',{name:'Điều hướng chính'}).getByRole('link',{name:'Bộ bài',exact:true})).toHaveAttribute('aria-current','location');
 await page.screenshot({path:testInfo.outputPath('quiz-viewport.png'),scale:'css',caret:'initial'});
 await page.getByRole('radio').first().check();await page.getByRole('button',{name:'Nộp bài và xem kết quả'}).click();
 await page.getByRole('button',{name:'Xác nhận nộp bài',exact:true}).click();
 await expect(page.getByRole('heading',{name:/^Kết quả:/})).toBeVisible();await expect(page.getByRole('button',{name:/^Xem lời giải câu/})).toHaveCount(10);
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:testInfo.outputPath('result-viewport.png'),scale:'css',caret:'initial'});
 await page.reload();await expect(page.getByText(/^Kết quả:/)).toBeVisible();
 await page.getByRole('link',{name:'Lịch sử',exact:true}).click();await expect(page.getByRole('link',{name:/Xem kết quả/}).first()).toBeVisible();
 await page.getByRole('button',{name:'Đăng xuất',exact:true}).click();await expect(page).toHaveURL(/login/);
});

test('loading shell while data is slow',async({page,request},testInfo)=>{
 if(testInfo.project.name==='desktop')await page.setViewportSize({width:1440,height:900});
 await page.emulateMedia({reducedMotion:'reduce'});
 await request.post('http://127.0.0.1:54339/test/mode',{data:{mode:'slow'}});
 await page.goto('/',{waitUntil:'commit'});
 await expect(page.getByText('Đang tải bộ bài N3…')).toBeVisible();
 const loading=page.getByRole('status',{name:'Đang tải bộ bài N3…'});
 await expect(loading.locator('.skeleton').first()).toHaveCSS('animation-name','none');
 await expect(loading.getByRole('button')).toHaveCount(0);
 await page.screenshot({path:testInfo.outputPath('home-loading.png'),fullPage:true,scale:'css',caret:'initial'});
 await expect(page.getByRole('button',{name:'Bắt đầu / Tiếp tục'})).toHaveCount(3);
 await expect(loading).toHaveCount(0);
});
