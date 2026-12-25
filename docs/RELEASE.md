# Phát hành và quay lui (G2–G9)

Cập nhật 25/12/2026. Tài liệu này là quy trình; **chưa có bước nào ở đây được thực hiện trên cloud** trừ khi STATUS/CHANGELOG ghi rõ.

## G2 Biến môi trường (Vercel; Preview và Production đặt riêng)

| Biến | Bắt buộc | Ghi chú |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | có | Public; quyền dữ liệu do GRANT/RLS/RPC. Không dùng service role. |
| `GEMINI_API_KEY` | có (Hỏi AI, OCR, trợ lý) | Chỉ server. Preview nên dùng khóa/dự án Google khác Production để không dùng chung hạn mức. |
| `GEMINI_MODEL` | không | Mặc định `gemini-3.5-flash-lite`. |
| `AI_PROVIDER=openai`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL` | không | Nhà cung cấp tương thích OpenAI (H5). |
| `AI_PROVIDER=mock` | **không bao giờ** ở Preview/Production | Chỉ test local; production từ chối. |

Quy tắc: không tiền tố `NEXT_PUBLIC_` cho secret; thay env xong phải Redeploy mới có hiệu lực.

## G3 Supabase Auth
Site URL = URL Production; Redirect URLs gồm `https://<production>/**`, `https://*-<team>.vercel.app/**` (Preview) và `http://localhost:3000/**`. Bật template email xác nhận/khôi phục (xem SETUP), bật Anonymous sign-ins + CAPTCHA nếu dùng chế độ làm thử.

## G4 Áp migration (cần sao lưu trước)
Thứ tự: `0004` → `0009` rồi seed `0003_lessons.sql`, `0004_kanji_strokes.sql`. **Production hiện chỉ có 0001–0003**; trang cũ chạy được với 0003. Migration chỉ thêm (không xóa dữ liệu); 0009 thay `practice_content`, `list_practice_sets`, policy đọc `practice_sets` và thêm cột cho `practice_sets`. Vì mã mới gọi RPC mới, **áp migration lên Production trước khi merge `main`**.
1. Sao lưu (Supabase Dashboard → Database → Backups, hoặc `pg_dump`). 2. Kiểm ledger/bảng đã có (`information_schema.tables`). 3. Chạy từng file một transaction. 4. Ghi thời gian + kết quả vào STATUS/CHANGELOG. 5. Chạy `scripts/ops/verify-rls.mjs`.
Muốn người kiểm duyệt: `UPDATE public.profiles SET is_moderator = true WHERE id = '<uuid>'` (SQL quản trị, web không làm được).
Hạn mức AI: `UPDATE public.ai_limits SET user_day = …` (sau khi đối chiếu RPM/RPD trong AI Studio).

## G5/G7 Kiểm trên môi trường thật
- RLS: `node --env-file=.env.local scripts/ops/verify-rls.mjs` (đặt `RLS_TEST_EMAIL/PASSWORD` cho tài khoản thử riêng; chỉ đọc).
- Smoke: `PREVIEW_URL=https://… [SMOKE_EMAIL=… SMOKE_PASSWORD=…] [PREVIEW_BYPASS_TOKEN=…] npx playwright test -c playwright.preview.config.ts`.

## G6/G8 Hiệu năng, lỗi, giám sát
- `/api/health` (200 khi DB truy cập được, 503 khi không): gắn UptimeRobot/Vercel Checks. Trang 404 (`not-found.tsx`), lỗi trang (`error.tsx`), lỗi layout (`global-error.tsx`).
- Log AI có cấu trúc, không PII: `ai_failure`, `ai_rate_limited`, `ai_not_configured` (Vercel → Logs; tạo cảnh báo trên các từ khóa này).
- Chi phí/hạn mức AI: `SELECT date_trunc('day', created_at), kind, status, count(*), sum(input_tokens), sum(output_tokens) FROM public.ai_usage GROUP BY 1,2,3 ORDER BY 1 DESC;`. Free tier không phát sinh phí; theo dõi lỗi `rate_limited` để biết khi nào cần nâng hạn mức hoặc giảm `ai_limits`.

## G9 Phát hành và quay lui
1. Áp migration (G4) → 2. mở PR, chờ Preview xanh + smoke/RLS đạt → 3. merge `main` (Vercel tự deploy Production) → 4. smoke trên Production, kiểm `/api/health`.
Quay lui:
- **Mã:** Vercel → Deployments → bản trước → *Instant Rollback* (không cần build lại), hoặc `git revert` merge commit rồi push.
- **DB:** migration chỉ thêm nên mã cũ vẫn chạy trên schema mới, trừ 0009 (đổi `practice_content`/`list_practice_sets`/policy `practice_sets`; mã cũ vẫn tương thích vì bộ chung giữ `owner_id IS NULL`). Chỉ khôi phục DB từ bản sao lưu khi dữ liệu hỏng; không chạy lệnh xóa.
- **AI:** đặt `ai_limits` về mức rất thấp hoặc xóa `GEMINI_API_KEY` trong Vercel + Redeploy để tắt tính năng AI mà không ảnh hưởng phần còn lại.
