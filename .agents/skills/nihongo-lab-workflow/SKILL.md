---
name: nihongo-lab-workflow
description: Dùng khi sửa tính năng, database, nội dung câu hỏi hoặc test của Nihongo Lab.
---

# Nihongo Lab workflow

## Phạm vi

Nihongo Lab dùng Next.js App Router, React, TypeScript, Tailwind, Supabase Auth và PostgreSQL.
Giao diện tiếng Việt, ưu tiên mobile; tập trung JLPT N3.
Luồng chính: chọn bộ bài → đăng nhập → làm bài → nộp → xem điểm và lời giải → xem lịch sử.
Không mở rộng sang AI, OCR, luyện nghe, flashcard hoặc lịch học trong giai đoạn này.
Đường dẫn bên dưới tính từ gốc repo, trừ liên kết tài nguyên của skill.

## Quy tắc bất biến

- Chấm điểm chỉ ở server/SQL qua RPC; không tin điểm hoặc user_id do client gửi.
- Không gửi answer_keys, đáp án đúng hay giải thích xuống client trước khi nộp, kể cả qua props, HTML hoặc bundle JSON.
- attempts lưu bản sao đề/đáp án lúc bắt đầu; sửa nội dung gốc không được đổi lượt làm đã tạo.
- Nộp và chấm trong transaction; giữ khóa chống xung đột. Nộp lại trả kết quả cũ, không sửa kết quả đã nộp.
- Câu bỏ trống tính sai.
- Bật RLS trên mọi bảng; dữ liệu cá nhân chỉ chủ sở hữu được truy cập. Metadata published công khai theo quyền hiện có; không biến nội dung chung thành dữ liệu riêng của từng user.
- RPC SECURITY DEFINER phải tự kiểm auth.uid/chủ sở hữu và phạm vi dữ liệu; không dựa riêng vào RLS. Không mở quyền SELECT answer_keys hoặc snapshot chứa đáp án cho web.
- Không đọc/in/commit secret, .env.local hay service_role key; không đưa service_role vào trình duyệt, không tắt RLS.

## Quy trình

1. Đọc AGENTS.md, README.md, docs/STATUS.md, docs/ARCHITECTURE.md và mục cuối docs/CHANGELOG.md. Khi tác động SQL/quyền, đọc thêm docs/DATABASE.md và docs/SETUP.md.
2. Kiểm git status/diff, source và tests ở vùng tác động; giữ thay đổi chưa commit của người dùng. Tài liệu lịch sử không chứng minh trạng thái DB hiện tại.
3. Đọc package.json để xác nhận lệnh. Trước sửa Next.js, đọc next.config.ts và guide liên quan trong node_modules/next/dist/docs/ khớp phiên bản đang cài; dùng docs chính thức khi cần. Giữ Cache Components, partialPrefetching, agentFeedback, Tailwind/Turbopack; đặt dữ liệu runtime dưới Suspense phù hợp, không tự nâng major.
4. Sửa nhỏ, đúng yêu cầu. Thay đổi schema/quyền/hàm SQL bằng migration số kế tiếp trong db/migrations/, không sửa hoặc tự apply lại migration cũ. Kiểm môi trường và trạng thái apply trước thao tác DB; tạo file không đồng nghĩa được phép deploy. Production merge/deploy và thay đổi DB phá hủy cần quyền riêng.
5. Với nội dung N3, sửa JSON trong content/ (content/practice/*.json cho đề, content/lessons/*.json cho bài; chạy npm run content:check), rồi chạy npm run seed:generate. scripts/generate-seed.mjs sinh db/seeds/0002_n3_starter.sql; không sửa tay seed sinh tự động. Generator chỉ tạo file, không apply DB; ON CONFLICT DO NOTHING không cập nhật câu đã tồn tại, nên cập nhật dữ liệu đã seed cần migration nội dung mới.
6. Bổ sung test khi thay đổi hành vi cần bảo vệ; kiểm owner isolation, ẩn đáp án, snapshot, nộp lặp và câu bỏ trống khi sửa logic liên quan. Chạy các lệnh kiểm tra bên dưới, kiểm luồng bị tác động trên desktop và mobile.
7. Sau thay đổi code/schema/config, cập nhật docs/STATUS.md và append docs/CHANGELOG.md; cập nhật ARCHITECTURE/DATABASE/LEARNING khi liên quan. Báo ngắn bằng tiếng Việt: đã đổi gì, lệnh thực chạy, kết quả, môi trường và phần chưa kiểm chứng.

## Lệnh thực tế trong package.json

Chạy từ gốc repo; đọc lại package.json nếu scripts thay đổi.

| Mục đích | Lệnh |
| --- | --- |
| Dev | `npm run dev` |
| Demo local dùng fixture | `npm run demo` |
| Lint | `npm run lint` |
| Test database/nội dung bằng PGlite | `npm test` |
| Test giao diện Playwright desktop và mobile | `npm run test:ui` |
| Production build local | `npm run build` |
| Sinh seed từ JSON | `npm run seed:generate` |

Chuỗi kiểm tra: `npm run lint` → `npm test` → `npm run test:ui` → `npm run build`.
Playwright tự khởi động fixture và Next dev; bảo đảm cổng 3100/54339 không bị demo chiếm trước khi chạy, không tự dừng process không rõ chủ sở hữu.
Demo/PGlite/Auth giả lập không thay kiểm email, JWT, refresh, PostgREST hoặc nhiều kết nối trên Supabase thật.

## Định nghĩa xong việc

- Lint, test database, test giao diện và build đều đạt; đã kiểm tra desktop và mobile cho luồng bị tác động.
- Các bất biến còn được giữ, tài liệu liên quan đã cập nhật, không lấn sang backlog.
- Chỉ báo kết quả thực chạy trong phiên; tách code/local test/Preview/Production. Nếu chưa chạy hoặc bị chặn, ghi rõ thiếu kiểm chứng và không tuyên bố hoàn tất; build xanh không chứng minh MVP/cloud hoàn tất.
- Nếu người dùng giới hạn lượt làm ở tài liệu/skill hoặc cấm chạy build/test, tuân thủ phạm vi đó và nêu rõ giới hạn, không chạy kiểm thử ứng dụng chỉ để đánh dấu xong.

## Phần còn thiếu đã biết

Chỉ triển khai khi được yêu cầu: lưu nháp khi tải lại trang; quên mật khẩu/gửi lại email xác nhận; phân trang lịch sử (hiện 50 lượt); công cụ quản trị soạn đề.
Nội dung N3 cần người có chuyên môn rà soát đáp án, giải thích và độ khó; test cấu trúc đạt không chứng minh nội dung chuẩn. Không tự khẳng định đáp án chuẩn hoặc gọi bộ tự biên soạn là đề JLPT chính thức.
