# Trạng thái Nihongo Lab

Cập nhật 16/12/2026 (Asia/Bangkok). Phiên A, B và C hoàn tất ở mức code + local test/ảnh (fixture); chưa apply cloud.

## Điểm bắt đầu

- [TASKS.md](TASKS.md) là nguồn sự thật cho tiến độ, tiêu chí xong và phiên hiện tại (**D**).
- A1–A7 và B1–B8 xong ở mức local (14/12). Nhánh: `feat/a6-a7-auth-a11y`, `chore/repo-structure`, `feat/b1-b4-data-foundation`, `feat/b5-b8-practice-core` (đã gộp A).
- C1–C7 xong ở mức local (16/12), nhánh `feat/c-daily-study`. Mục tiếp theo: việc vận hành cloud (dưới), sau đó Phiên D (Kanji, ngữ pháp, ghi chú, tiến độ).
- **Chưa làm được ở máy dev:** push GitHub, apply 0004/0005/**0006** + seed 0003 (nay 3,3 MB, 8.034 từ) lên Supabase, cấu hình email template/Anonymous sign-ins/CAPTCHA, kiểm Preview — xem SETUP.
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
