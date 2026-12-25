# Trạng thái Nihongo Lab

Cập nhật 25/12/2026 (Asia/Bangkok). Phiên A–E hoàn tất ở mức code + local test/ảnh (fixture); chưa apply cloud.

## Điểm bắt đầu

- [TASKS.md](TASKS.md) là nguồn sự thật cho tiến độ, tiêu chí xong và phiên hiện tại (**E**).
- A1–A7 và B1–B8 xong ở mức local (14/12). Nhánh: `feat/a6-a7-auth-a11y`, `chore/repo-structure`, `feat/b1-b4-data-foundation`, `feat/b5-b8-practice-core` (đã gộp A).
- C1–C7 xong ở mức local (16/12), nhánh `feat/c-daily-study`.
- D1–D6 xong ở mức local (17/12), cùng nhánh `feat/c-daily-study`. E1–E8 (AI Gemini) xong ở mức local 25/12, nhánh `feat/e-ai`. Mục tiếp theo: Phiên F (OCR) và việc vận hành cloud (dưới); Phiên G cần quyền production.
- **Chưa làm được ở máy dev:** push GitHub, apply 0004–**0008** + seed 0003 (nay ~4,5 MB: 8.034 từ, 2.211 Kanji, 20 điểm ngữ pháp) và **0004_kanji_strokes** (2,1 MB) lên Supabase, cấu hình email template/Anonymous sign-ins/CAPTCHA, kiểm Preview — xem SETUP.
- Dùng [skill UI](../.agents/skills/nihongo-lab-ui/SKILL.md): desktop-first, sidebar từ 768px, tab bar dưới trên mobile.
- Xác nhận nộp (A3) và lời giải (A4) dùng panel phải ≥768px/bottom sheet mobile, có nền inert, Escape/đóng và trả focus.

## Bằng chứng và giới hạn

- A4 lượt trước: lint/build exit 0; npm test 10/10; UI liên quan 14/14, toàn bộ 30/30. Kiểm điểm hỗn hợp/trắng/tối đa, lời giải đúng câu, reload/lịch sử, Tab/Shift+Tab/Escape/trả focus, resize 767/768px, viewport thấp, loading/lỗi/retry và reduced motion.
- Ảnh results/explanation đã xem ở 1440/390px: `test-results/results-mixed-result-opens-9ed41-s-resize-and-scroll-support-{desktop,mobile}/`. Chữ/nền A4 đạt AA; trạng thái dùng chữ/icon tối trên nền xanh/cam nhạt, không chỉ dựa màu.
- Results chỉ nhận dữ liệu khi server xác nhận trạng thái submitted; điểm lấy từ RPC, không chấm lại ở client. Test HTML trước nộp không chứa key/lời giải; test Node đọc đáp án fixture, app không import nội dung seed.
- Đã giữ cache dev cũ ở `/tmp` và tạo mới để tránh lỗi CSS đã gặp ở A3; output CSS dev/build có style A4. Test lỗi dùng selector trong main để tránh trùng route announcer của Next.
- Next CLI tiếp tục dừng vì cảnh báo bảo mật; build/test UI đạt sau retry. Chưa nâng dependency hoặc xác minh bản vá; cần xử lý trong lượt có quyền riêng.
- Bằng chứng A2/A3 ở CHANGELOG; A1 và kết quả cũ: [PROJECT_HISTORY](PROJECT_HISTORY.md#ui-desktop-first-2026-11-21).
- Chưa kiểm Preview/Production mới, thiết bị iOS thật, email/JWT/refresh hay concurrency nhiều kết nối.
- Migration 0003–0005 + seed N3/lessons chỉ có bằng chứng local (PGlite); không coi tài liệu là bằng chứng apply cloud.
- Bộ N3 3×10 câu tự biên soạn vẫn cần người có chuyên môn rà soát.
- Công cụ soạn đề còn thiếu. Legacy snapshot và thứ tự câu đã sửa ở 0005 (local).

## Quy trình hiện hành

- AGENTS.md đã áp dụng diff được duyệt: đọc TASKS + STATUS trước, tài liệu chuyên đề khi liên quan; kiểm thử theo bậc.
- Giữ thay đổi chưa commit của người dùng; A4 sửa trang attempts/Results/CSS, test/fixture và tài liệu. Không thêm dependency, đổi action chấm bài, sửa/apply SQL, commit hay deploy.
- Sau thay đổi, cập nhật tiến độ ở TASKS; STATUS chỉ giữ điểm bắt đầu và giới hạn còn hiệu lực.

- A5 26/11: nâng Next 16.4.3 → 16.4.6 để xử lý chặn bảo mật; lint/build đạt, npm test 10/10, test:ui 32/32. Đã xem ảnh lịch sử 1440/390px: `test-results/history-a5-{1440,390}.png`; kiểm responsive 1440/1280/768/767/390 và không tràn ngang. Chỉ local fixture; chưa kiểm Preview/Production/iOS thật.

- A6/A7 14/12: lint/build đạt, npm test 10/10, test:ui 40/40; ảnh `test-results/auth-login-*/`. Chưa kiểm Preview/Production/Supabase thật (máy dev không truy cập được GitHub/Supabase lúc làm).
- B 14/12: lint/tsc/build đạt, npm test 23/23, test:ui 48 case (46 đạt lần đầu; 2 case home/results chỉnh theo đường dẫn content và tab-order mới, đã chạy lại đạt). Ảnh: `test-results/core-*/` (draft-error, recover, history-page1, trial-account; 1280/390px).

- C 16/12: lint/tsc/build đạt, npm test 31/31 (study.test.mjs 8 test: RLS/anon, SRS, sổ lỗi sai, streak, tra cứu), test:ui 68/68. Ảnh: `test-results/study-*/` (today, review, mistake, lesson, search, nav 6 mục; 1280/390px).
- **Cần người xác nhận trước production:** giấy phép từ vựng C1 (MIT bộ CSV; gốc tanos.co.uk CC BY chưa xác minh trực tiếp; cần ghi công), nghĩa hiện tiếng Anh, bộ N3 tự biên soạn vẫn cần chuyên gia rà soát.
- Chưa kiểm: Preview/Production, Supabase thật (RPC trả jsonb qua PostgREST), múi giờ `app_today()` trên Postgres thật, hiệu năng tra cứu ILIKE trên bảng lớn (chưa có index trigram), iOS thật.
- D 17/12: lint/tsc/build đạt, npm test 38/38 (`kanji-grammar.test.mjs` 7 test mới; study/content-model cập nhật số đếm), test:ui 82/82 (`kanji.spec.ts` 7 case × 2 viewport). Chạy Playwright cần Node ≥20 (`~/.nvm/versions/node/v24.24.0`; Node mặc định 18 bị từ chối). Ảnh: `test-results/kanji-*/` (kanji-lesson/detail, grammar-lesson, search-kanji, kanji-note, progress; 1280/390px).
- **Cần người xác nhận trước production (D):** KanjiVG CC BY-SA 3.0 và KANJIDIC2 CC BY-SA 4.0 (ghi công + chia sẻ tương tự với CSDL/seed), cấp N từ kanji-data/tanos.co.uk, 20 điểm ngữ pháp N5–N4 tự biên soạn cần giáo viên rà soát; N3–N1 chưa có ngữ pháp. Trang "Nguồn và ghi công" (G1) đã có ở `/sources` (25/12, local); điều khoản/riêng tư là bản nháp chờ duyệt.
- Chưa kiểm D: Supabase thật (RPC jsonb qua PostgREST, `kanji_strokes` 2,1 MB seed), trình đọc màn hình với `<ruby>`, iOS thật, furigana theo tài khoản (hiện chỉ localStorage), tra Kanji bằng romaji/tiếng Việt, hiệu năng `search_kanji` (quét ~2.200 dòng).
- G1 25/12: lint/tsc/build đạt, npm test 38/38, test:ui đủ bộ (legal.spec.ts mới). Còn lại của V1: E (cần khóa Gemini + quyết định hạn mức), F (Storage + Gemini vision), G2–G9 (cần quyền Vercel/Supabase production) — chưa làm.
- E 25/12: tính năng AI chỉ phía server (`src/lib/ai/core.ts`), khóa `GEMINI_API_KEY` trong `.env.local` (không đọc/in). Đã gọi thật Gemini 1 lần (`gemini-3.5-flash-lite`) để kiểm provider; test tự động chỉ dùng mock/fetch giả. Hạn mức 3/phút·15/ngày mỗi người, 8/phút·200/ngày toàn app là số tự đặt thấp hơn free tier; **RPM/RPD thật của model chưa đối chiếu** (xem AI Studio). Chưa apply 0008 lên Supabase, chưa kiểm Gemini qua Vercel/Preview, chưa kiểm chất lượng nội dung AI (tiếng Nhật/Việt) bằng người, chưa có chặn spam tài khoản ẩn danh ngoài hạn mức toàn app. Kiểm E đầy đủ 25/12: lint/tsc/build đạt, npm test 58/58, test:ui 88/88.
- F/H 25/12: F1 đổi thiết kế (không lưu ảnh nên không dùng Storage), F2–F7, H1–H5 xong ở mức code + local test (migration 0009; chưa apply cloud). Chưa thử OCR với ảnh đề thật, giọng đọc/PWA trên thiết bị thật, quy trình kiểm duyệt với người thật. **G2–G5, G7, G9 chưa làm**: môi trường này không có khóa quản trị Supabase hay đăng nhập Vercel; xem docs/RELEASE.md. Production hiện chỉ có migration 0001–0003, nên phải áp 0004–0009 TRƯỚC khi merge `main`. Kiểm đầy đủ 25/12: lint/tsc/build đạt, npm test 72/72, test:ui 104/104.
