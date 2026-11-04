# Trạng thái Nihongo Lab

Cập nhật 04/11/2026, Asia/Bangkok. **Code MVP có trong working tree; kiểm thử local có bằng chứng; cloud mới chưa được xác minh.** Lượt này chỉ format SQL, rà Git và hoàn thiện docs, không phát triển tính năng/UI.

## Mục tiêu và Git

Luồng N3: danh sách → auth/profile → trắc nghiệm → nộp/chấm server → lời giải/lịch sử. Có 3 bộ × 10 câu tự biên soạn; cần giáo viên rà nội dung/mức độ trước phát hành rộng. Mốc mong muốn 05/11/2026 (ngày mai), hạn 09/11/2026 chưa qua; kiểm cloud vẫn cần làm. AI/OCR/nghe/flashcard/lịch học/tiếng Anh là backlog.

Nhánh `feat/practice-ui`, HEAD `d7ac2a0`; 5 commit trong Git. Nhiều code/docs/dependency chưa commit từ phiên 02/11, giữ nguyên. Không commit/push/merge/deploy lượt 04/11; remote không kiểm lại. `.codex/config.toml` có sẵn, giữ nguyên.

## Đã có

- UI danh sách, login, history, attempts và error: `src/app/`; components dùng chung, loading/error/empty/retry. Bộ demo không đủ nội dung bị chặn bắt đầu.
- Auth SSR cookie, getUser, proxy: `src/lib/supabase/server.ts`, `src/lib/practice/user.ts`, `src/proxy.ts`; email callback `src/app/auth/confirm/route.ts`.
- Migration 0003: profile trigger/backfill, owner RLS/column grants, snapshot, RPC list/start/get/submit. Chấm transaction, row lock, idempotence; không tin điểm/user_id từ client, không mở answer_keys.
- `content/n3-starter.json` và seed N3 sinh tự động; demo local PGlite/Auth giả lập. `npm run demo` mở cổng 3100 khi khởi chạy; **không xác nhận process demo hiện còn chạy**.
- README mở rộng; [PROJECT_HISTORY](PROJECT_HISTORY.md) tái dựng tiến trình; [REPOSITORY_REVIEW](REPOSITORY_REVIEW.md) ghi Graphify/file/SQL audit. Format 3 migration + seed demo, giữ 7 body và mọi token; seed N3 giữ nguyên byte.

## Kiểm thử và bằng chứng

| Kiểm tra | Ngày / kết quả | Giới hạn |
| --- | --- | --- |
| Token/literal/comment/body SQL trước–sau | 04/11: bằng nhau trên 5 file | Scanner giới hạn cú pháp hiện có; không phải parser tổng quát |
| npm test | 04/11: 10/10 ngoài sandbox | PGlite tạm; lần sandbox chỉ hiện một file pass, không dùng làm bằng chứng 10 ca |
| npm run lint | 04/11: exit 0 | Không chứng minh UI/cloud |
| Build/TypeScript | 02/11: qua theo log phiên | Không chạy lại 04/11 vì app/config không đổi |
| Browser desktop/mobile | 02/11: 8/8 theo log phiên | Auth/PostgREST giả lập; không test lại 04/11 |
| Demo smoke | 02/11: một câu đúng, điểm 1/10 | Dữ liệu tạm, không phải production |

SQL test gồm published/draft, hai user, cấm đọc key/snapshot, option sai câu/câu ngoài bộ/điểm giả, giữ snapshot khi sửa đề, nộp lặp, blank và thiếu options. Diff, link docs và Gitignore kiểm trong lượt review; chi tiết REPOSITORY_REVIEW.

## Local / Preview / Production / migration

- Local CLI: Node 24.22.2, npm 11.19.1. Lock: Next 16.4.3, React 19.3.0, SSR 0.12.7; không đổi dependency lượt này.
- Cloud 0001/0002 + seed demo: apply qua DataGrip **theo bàn giao**. API baseline production ghi nhận HTTP 200/no-store/một demo lúc 18:23 +07 ngày 02/11. Không kiểm lại endpoint/catalog ngày 04/11.
- **0003 + seed N3 chỉ có bằng chứng local; chưa có bằng chứng apply cloud.** App mới cần RPC list_practice_sets. Xem SETUP trước chạy với cloud.
- Preview mới chưa tạo/kiểm; production UI mới chưa có bằng chứng deploy. Preview có thể chung Supabase production. Chưa xác minh backup/restore, migration ledger/CI ngoài repo.
- Graphify không truy cập được tại PATH/tool/skill đã tìm. Không lập graph/không gửi dữ liệu; thay bằng đọc source và imports/RPC.

## Blocker / giới hạn

Cần quyền và cấu hình đúng DB test để apply mới và kiểm email/JWT/refresh/PostgREST, hai tài khoản thật, race nhiều kết nối. Chưa lưu nháp (reload mất lựa chọn), history 50 lượt, chưa reset password/resend UI. Lượt legacy không snapshot và thứ tự aggregate get_attempt là phát hiện cần review riêng, **không sửa logic trong lượt format**. Nội dung chưa được chuyên gia đánh giá. Secret scan giới hạn pattern/history reachable, không thay audit bảo mật đầy đủ.

## Ba việc tiếp theo

1. Review working tree và nội dung N3; Hoang thử demo/UI theo [SETUP](SETUP.md), quyết định SVG starter và cấu hình MCP nào muốn chia sẻ.
2. Xác định DB test/ledger, preflight/apply 0003 + seed mới khi được phép, cấu hình Auth và kiểm hai user/refresh/đồng thời; review phát hiện legacy/thứ tự câu.
3. Review/commit/push theo quyền được cấp, kiểm Preview runtime rồi mới xin merge/deploy production.

## Bắt đầu phiên tiếp theo tại đây

Đọc STATUS, ARCHITECTURE, mục cuối CHANGELOG; xem PROJECT_HISTORY và REPOSITORY_REVIEW nếu cần bối cảnh. Kiểm git diff/status trước sửa, không ghi đè UI người dùng. Đọc DATABASE/SETUP trước SQL. Không chạy lại migration đã apply và không coi build/test fixture là bằng chứng cloud.
