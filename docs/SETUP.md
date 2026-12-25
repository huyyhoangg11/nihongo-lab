# Chạy thử và cấu hình Supabase

## Thử UI ngay, không cần apply cloud

```bash
npm ci
npm run demo
```

Mở **http://127.0.0.1:3100**. Tài khoản demo: `test@example.com`, mật khẩu `testpass123` (chỉ là fixture công khai local, không phải tài khoản cloud).

Demo dùng PostgreSQL PGlite trong bộ nhớ với các migration thật; API/Auth được giả lập. Đăng nhập → chọn bộ → trả lời → nộp → xem lời giải → lịch sử → đăng xuất. Dừng bằng Ctrl+C; dữ liệu demo mất khi dừng. Chỉ bind localhost. Không deploy `scripts/mock-supabase.mjs`; không dùng fixture để chứng minh email/JWT/refresh thật. Form đăng ký trong demo chỉ mô phỏng thông báo gửi mail, không gửi email hay tạo tài khoản mới.

## Chạy với Supabase thật

### 1. Chuẩn bị DB (người vận hành thực hiện)

Xác định đúng project và liệu Preview có chung DB Production. Chưa có bằng chứng backup/restore, nên ưu tiên project test riêng. Không chạy lại 0001/0002 trên DB đã apply. Nếu project mới hoàn toàn, chạy lần lượt 0001 → 0002 → 0003, rồi seed 0001 demo nếu muốn và seed 0002 N3.

Trên DB hiện có, kiểm tra trước khi apply 0003:

```sql
-- Nếu query có dòng, dừng để xem dữ liệu trước khi tạo unique index mới.
SELECT user_id, practice_set_id, count(*) FROM public.attempts
WHERE status='in_progress' GROUP BY user_id, practice_set_id HAVING count(*)>1;
-- Nếu cột hoặc trigger này đã có, xác minh migration đã chạy thay vì chạy lại.
SELECT column_name FROM information_schema.columns
WHERE table_schema='public' AND table_name='attempts'
AND column_name IN ('content_snapshot','answers_snapshot');
SELECT trigger_name FROM information_schema.triggers
WHERE trigger_schema='auth' AND trigger_name='on_auth_user_created';
```

1. Review và chạy `db/migrations/0003_auth_practice.sql` trong DataGrip bằng kết nối quản trị. File có transaction; không xóa bảng/dữ liệu. Thêm trigger/profile backfill, snapshot, policies và RPC. Nếu có lỗi, rollback và kiểm tra; không bỏ từng dòng để cố chạy tiếp.
2. (Phiên B/C) Chạy tiếp `db/migrations/0004_content_model.sql`, `0005_attempt_drafts.sql`, `0006_study.sql` rồi `0007_kanji_grammar_notes.sql` và `0008_ai_usage.sql` (Phiên E: hạn mức/cache/nháp AI; cần cho Hỏi AI) (Phiên D; mỗi file một transaction, không xóa dữ liệu; 0005 thay 3 hàm RPC bằng CREATE OR REPLACE). Seed: 0002, `0003_lessons.sql` (nay ~4,5 MB, gồm 2.211 Kanji + ngữ pháp) rồi `0004_kanji_strokes.sql` (2,1 MB nét viết KanjiVG; CC BY-SA 3.0 cần ghi công và xem xét điều kiện chia sẻ tương tự). Chạy theo từng phần nếu trình soạn thảo giới hạn; xác nhận giấy phép từ vựng/Kanji trước. Không chạy lại file đã apply; kiểm `information_schema.tables` có `lessons` và cột `attempts.draft_answers` trước.
3. Chạy `db/seeds/0002_n3_starter.sql`. Đây là 30 câu tự biên soạn, đã rà soát trong phiên và kiểm tra cấu trúc tự động; chưa có giáo viên kiểm định mức độ N3. Dùng để thử nghiệm trước. Seed ON CONFLICT DO NOTHING không cập nhật nội dung đã tồn tại.
4. Ghi thời gian, DB đích và kết quả vào STATUS/CHANGELOG. Phiên Codex chưa apply hai file này trên cloud.

Kiểm tra bằng vai trò anon trong transaction:

```sql
BEGIN;
SET LOCAL ROLE anon;
SELECT id,title,question_count,ready FROM public.list_practice_sets();
ROLLBACK;
```

Kỳ vọng 3 bộ ready với 10 câu, thêm demo ready=false nếu seed demo có sẵn. Draft không hiện. Kiểm tra riêng SELECT answer_keys phải bị từ chối, không chạy cùng transaction vừa dùng nếu muốn xem các kết quả khác sau lỗi.

### 2. Cấu hình Auth trong Supabase Dashboard

- Authentication → Providers: bật Email/password. Giữ email confirmation theo nhu cầu test thật; kiểm tra giới hạn gửi email/SMTP của project.
- URL Configuration: Site URL đặt `http://localhost:3000` khi test local trên project riêng; khi deploy production dùng `https://nihongo-lab-nine.vercel.app`. Allow list redirect gồm local và đúng URL Preview/production cần dùng.
- Email Templates → Confirm signup: dùng URL xác nhận phù hợp môi trường, ví dụ:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email">Xác nhận tài khoản</a>
```

Quên mật khẩu: Authentication → Email Templates → Reset Password dùng `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">Đặt lại mật khẩu</a>`; Confirm signup có thể dùng `type=email` như trên. Chức năng làm thử: Authentication → Sign In / Providers → bật *Allow anonymous sign-ins*, bật CAPTCHA/giới hạn tốc độ trước khi mở công khai, lên lịch dọn tài khoản ẩn danh (DATABASE.md). Không bật nếu chưa chấp nhận rủi ro tạo tài khoản hàng loạt.

Ứng dụng không nhận redirect tùy ý từ query; sau xác nhận luôn tới `/history`. Template dùng SiteURL nên nếu chung project, mail sẽ quay về môi trường được đặt SiteURL, không tự quay về Preview. Để test đăng ký local/Preview đầy đủ, dùng project test riêng hoặc chủ động cấu hình SiteURL đúng đích. Không đổi SiteURL production chỉ để test Preview mà không đánh giá ảnh hưởng.

### 3. Chạy app

`.env.local` chỉ cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, không cần service role. Không in/commit giá trị. Dừng demo trước khi chạy dev bình thường.

```bash
npm run dev
```

Mở http://localhost:3000. Trước khi apply 0003, API danh sách mới sẽ báo lỗi vì chưa có RPC; đây không phải lý do mở thêm quyền bảng. Sau apply/seed mới test đầy đủ.

### 4. Kiểm thử cloud bắt buộc trước phát hành

- Tạo 2 tài khoản thật A/B, xác nhận email; profile tạo đúng. Đăng nhập, reload, session hết hạn/refresh, logout và link xác nhận sai/hết hạn.
- A bắt đầu/nộp; B truy cập URL lượt A phải bị từ chối. B không thấy lượt A trong lịch sử.
- Network trước nộp không có correct_option_id/explanation. Truy vấn trực tiếp answer_keys/content_snapshot bị từ chối.
- Gửi option sai câu/điểm giả phải không đổi kết quả; hai tab nộp đồng thời chỉ ra một kết quả; thử bắt đầu cùng bộ ở hai tab, chỉ một lượt đang làm.
- Sửa nội dung đề sau bắt đầu không đổi snapshot/lời giải của lượt đó. Không sửa trực tiếp snapshot bằng tài khoản quản trị.
- Chạy `npm run lint`, `npm test`, `npm run test:ui`, `npm run build`. UI tests chạy fixture riêng; không thay test cloud.
- Push/Preview theo quyền được cấp, kiểm runtime trên Preview rồi mới xin merge/deploy production. Không coi build xanh là đã deploy.

## Giới hạn bản đầu

Lựa chọn được tự lưu nháp (cần 0005); lịch sử phân trang 20 lượt. Chưa có dashboard chỉnh đề, backup/restore, migration runner/CI. AI/OCR/flashcard vẫn backlog.

## Biến môi trường AI (Phiên E)
- Local: thêm `GEMINI_API_KEY=...` vào `.env.local` (đã bị .gitignore). Tùy chọn `GEMINI_MODEL`. Không đặt tiền tố `NEXT_PUBLIC_`.
- Vercel (G2): thêm cùng biến cho Preview và Production riêng; không đặt `AI_PROVIDER=mock` ở Production (bị từ chối). Hạn mức đổi bằng `UPDATE public.ai_limits ...` sau khi kiểm bảng hạn mức thực tế trong AI Studio.
