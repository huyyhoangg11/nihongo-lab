# Trạng thái Nihongo Lab

Cập nhật 14/12/2026 (Asia/Bangkok). Phiên A hoàn tất: code + local test/ảnh bằng fixture.

## Điểm bắt đầu

- [TASKS.md](TASKS.md) là nguồn sự thật cho tiến độ, tiêu chí xong và phiên hiện tại (**A**).
- A1–A7 xong bằng local test/ảnh (A6/A7 14/12). Nhánh `feat/a6-a7-auth-a11y`; Phiên B ở các nhánh `chore/*`, `feat/b*`.
- Mục tiếp theo: Phiên B (xem TASKS).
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
- Migration 0003 + seed N3 chỉ có bằng chứng local; không coi tài liệu là bằng chứng apply cloud.
- Bộ N3 3×10 câu tự biên soạn vẫn cần người có chuyên môn rà soát.
- Lưu nháp, quên mật khẩu/resend, phân trang và công cụ soạn đề còn thiếu; legacy snapshot/thứ tự câu chờ review riêng.

## Quy trình hiện hành

- AGENTS.md đã áp dụng diff được duyệt: đọc TASKS + STATUS trước, tài liệu chuyên đề khi liên quan; kiểm thử theo bậc.
- Giữ thay đổi chưa commit của người dùng; A4 sửa trang attempts/Results/CSS, test/fixture và tài liệu. Không thêm dependency, đổi action chấm bài, sửa/apply SQL, commit hay deploy.
- Sau thay đổi, cập nhật tiến độ ở TASKS; STATUS chỉ giữ điểm bắt đầu và giới hạn còn hiệu lực.

- A5 26/11: nâng Next 16.4.3 → 16.4.6 để xử lý chặn bảo mật; lint/build đạt, npm test 10/10, test:ui 32/32. Đã xem ảnh lịch sử 1440/390px: `test-results/history-a5-{1440,390}.png`; kiểm responsive 1440/1280/768/767/390 và không tràn ngang. Chỉ local fixture; chưa kiểm Preview/Production/iOS thật.

- A6/A7 14/12: lint/build đạt, npm test 10/10, test:ui 40/40; ảnh `test-results/auth-login-*/`. Chưa kiểm Preview/Production/Supabase thật (máy dev không truy cập được GitHub/Supabase lúc làm).
