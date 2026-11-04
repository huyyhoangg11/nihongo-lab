# Nhật ký phiên (chỉ append)

## 02/11/2026, 18:23–đang thực hiện, Asia/Bangkok (+07)

- Mục tiêu: chốt baseline/tài liệu (A), triển khai UI danh sách (B).
- Đã thay đổi: tạo AGENTS.md, docs STATUS/ARCHITECTURE/DATABASE/CHANGELOG/LEARNING, viết README; page N3 với loading/error/empty và demo chưa mở làm; helper truy vấn dùng chung, API lọc N3/published và no-store cả lỗi; layout metadata/lang vi.
- Baseline: local/remote main `d7ac2a0`; các commit 2214580, 7876e8d, 8c48241 tồn tại trong log. Tạo nhánh feat/practice-ui từ main khớp remote. `.codex/` untracked có sẵn được giữ nguyên. Chưa commit/push/deploy.
- Database migration và trạng thái apply: không thay SQL/không apply. 0001/0002/seed đã apply chỉ theo bàn giao; production API 200 không thay bằng chứng catalog DB.
- Đã kiểm tra: git status/log/remote/ls-remote; đọc source/config/SQL/lockfile; Node/npm version; curl production endpoint trả 200, no-store, đúng một published demo. Sandbox DNS và .git read-only được giải quyết bằng lệnh có cấp quyền.
- Kết quả/giới hạn: baseline runtime đọc metadata được; UI local đang chờ lint/build/runtime. Chưa kiểm tra Preview mới, tài khoản/owner policies, catalog DB, backup/restore hoặc UI browser.
- Ảnh hưởng deploy/DB: chỉ local; API sẽ chỉ trả N3 thay vì mọi level khi deploy. Không thay quyền DB.
- Bước tiếp: hoàn tất kiểm thử lát B, ghi kết quả bổ sung tại cuối log; sau review bắt đầu auth/profile.

### Bổ sung cuối phiên — 02/11/2026 18:29 +07

- `npm run lint`: lần đầu báo no-html-link-for-pages; đổi retry thành form GET với button để tải lại trang; chạy lại exit 0.
- `npx tsc --noEmit`: qua, không chẩn đoán lỗi. `git diff --check`: qua.
- `npm run build`: exit 1, Turbopack CSS loader cần tạo process/bind port nhưng bị EPERM. Đã thử lại bằng require_escalated, vẫn cùng lỗi. Chưa thể kết luận build ứng dụng thành công; không sửa config để lách môi trường.
- Chưa kiểm chứng UI runtime, desktop/mobile, loading/error/empty bằng trình duyệt; chưa có test tự động UI. API production đã kiểm tra là bản baseline, không phải code local mới.
- STATUS/ARCHITECTURE/LEARNING cập nhật kết quả thật. Không migration, commit, push, Preview hay deploy production trong phiên.
- Bước đầu phiên sau: chạy `npm run build` trong terminal có quyền bind port; sau khi qua, `npm run dev`, kiểm tra `/` và `/api/practice-sets`, UI desktop/mobile và lỗi/rỗng. Sau review lát B mới tiếp tục auth/profile.

## 02/11/2026, 18:35–23:15 +07 (Asia/Bangkok; có gián đoạn rồi tiếp tục) — Luồng MVP local và UI test

- Mục tiêu: hoàn tất lát danh sách và xây luồng auth/làm bài/chấm/lịch sử với UI đơn giản, có bản thử ngay.
- Đã thay đổi và file chính: `src/app/login`, `auth/confirm`, `attempts`, `history`, `error.tsx`; components Shell/StartForm; Supabase server/proxy/user helpers; danh sách dùng RPC ready; CSS field/button và light theme; package/lock thêm SSR/PGlite/Playwright; content JSON, generator SQL, demo fixture, tests DB/UI và Playwright config. Giữ nguyên next.config, không nâng major.
- Database migration/apply: tạo 0003_auth_practice (profile trigger/backfill, owner RLS/column grants, snapshot, list/start/get/submit RPC); seed 0002 N3 gồm 3×10 câu tự biên soạn. Apply thành công trong PGlite tạm, **chưa apply cloud**. attempt_answers giữ nguyên, luồng mới dùng answers_snapshot. Kiểm ready tại list/start, không sửa published demo.
- Đã kiểm tra: npm run lint qua; npm run build qua (TypeScript và prerender); npm test 10/10; npm run test:ui 8/8 trên desktop/mobile, đã xem screenshot danh sách. Test SQL kiểm hai user, dữ liệu private, điểm giả, lựa chọn sai câu, snapshot, nộp lặp, blank, incomplete/no-options. Browser dùng Auth giả lập + SQL thật PGlite, không tài khoản cloud.
- Lỗi và cách xử lý: build đầu phiên vẫn báo EPERM dù socket local hoạt động; chuyển cache .next cũ sang /tmp, build qua. Test UI ban đầu bắt Date.now trong auth prerender; thêm connection trước tạo client. Sửa selector test tránh trùng route announcer của Next. Review thêm case 0 options khiến jsonb_array_length nhận JSON null; đổi aggregate options về [] và thêm regression test qua.
- Kết quả/giới hạn: luồng chạy local đã kiểm; chưa cloud email confirmation/JWT refresh/PostgREST/concurrent connections; chưa nội dung được giáo viên đánh giá độ khó N3. Chưa reset password/resend UI/lưu nháp/phân trang lịch sử/backup/CI. npm install báo 16 moderate advisories; không tự chạy audit fix --force hoặc nâng major.
- Ảnh hưởng deploy/DB: không commit/push/merge/deploy hoặc apply cloud; phiên bản app mới cần migration 0003 trước chạy cloud. `.codex/` giữ nguyên; AGENTS giữ các block Next tự thêm. Docs STATUS/ARCHITECTURE/DATABASE/LEARNING/README cập nhật, thêm SETUP hướng dẫn demo và thao tác DataGrip/Auth.
- Bước đầu tiên phiên sau: Hoang thử `npm run demo` (localhost:3100), review UI; sau đó làm preflight/apply 0003 + seed trên DB test, cấu hình email và kiểm hai user thật trước Preview/production.

### Chốt kiểm thử 02/11/2026 23:15 +07

- Chạy lại build sau khi tiếp tục: exit 0, đủ routes và Proxy; giữ Next config.
- `npm run demo` khởi động thành công, browser smoke login → chọn 1 câu → nộp hiển thị 1/10. API demo trả 3 bộ ready × 10 câu và demo ready=false, không draft. Demo đang chạy cổng 3100 để Hoang thử.
- Test cuối: 10 SQL tests qua (bổ sung zero-options và blank submission/auth uid), 8 UI tests qua. `git diff --check` cuối qua. UI test suite chạy trước bổ sung SQL xử lý zero-options; bản SQL cuối đã được test SQL và demo smoke.
- Đã đọc hướng dẫn feedback Next theo AGENTS; chuẩn bị bản nháp ẩn danh về lỗi build tồn tại qua cache, chỉ mở form review, không tự gửi phản hồi.

## 04/11/2026 17:52 +0700 — Rà soát, format SQL và hoàn thiện tài liệu

- Mục tiêu: chỉ định dạng SQL, rà file/Gitignore, README và lịch sử; không tính năng/UI.
- Baseline: nhánh feat/practice-ui, HEAD d7ac2a0; giữ mọi thay đổi chưa commit. Đã chụp manifest/bản trước sửa 54 file không chứa env/cấu hình riêng vào /tmp để phân biệt diff lượt này với diff HEAD.
- File thay đổi: format 0001/0002/0003 migrations và seed demo 0001; README viết lại theo trạng thái thật; thêm PROJECT_HISTORY và REPOSITORY_REVIEW; cập nhật STATUS/ARCHITECTURE/DATABASE/LEARNING và append CHANGELOG; bổ sung quy tắc duy trì báo cáo trong AGENTS, giữ block Next; thêm ignore log/cache/editor recovery vào .gitignore.
- SQL/apply: scanner token trước/sau bằng nhau trên 5 SQL, literal/comment/case và 7 dollar body giữ nguyên. Seed N3 sinh tự động không đổi byte. Không thấy checksum runner/ledger trong repo; cloud ledger chưa kiểm. Không apply migration cloud, không sửa logic SQL.
- Graphify: không truy cập được qua PATH, Python module, tool catalog hoặc skill/path đã tìm (gồm tìm tên trong home tới độ sâu 5). Không đoán lệnh, cài lại hay lập graph. Dùng rg/source/RPC/scripts và commit để đối chiếu.
- File audit: không xóa/bỏ theo dõi file nào. SVG starter không thấy reference nhưng giữ để chủ dự án quyết định. Giữ .codex/config.toml và .env.example (giá trị trống). git ls-files --cached --ignored --exclude-standard không có file. Không ignore cả thư mục agent/docs.
- Kiểm tra thực chạy: npm run lint exit 0; npm test trong sandbox chỉ báo 1 file pass nên chưa tính 10 ca. Chạy lại npm test ngoài sandbox có 10/10 qua trên PGlite. Token signature bằng nhau; kiểm diff từng SQL và git diff --check qua; 21 link Markdown local tồn tại, npm run README khớp scripts. Pattern scan 26 blob reachable Git history và nguồn working tree trong manifest không có hit, không in/đọc env thật; đây không phải chứng nhận không còn mọi loại secret.
- Bảo toàn phạm vi: manifest so đầu lượt xác nhận không đổi source/app/scripts/tests/content/dependency/config Next/Playwright. Không chạy build/browser lại vì chỉ SQL whitespace/docs/ignore; kết quả 02/11 giữ nhãn lịch sử. Không gọi endpoint production/Preview hay SQL cloud trong lượt này.
- Phát hiện chưa sửa: get_attempt chưa ORDER BY rõ cho aggregate; start_attempt có thể tái dùng lượt legacy thiếu snapshot. Ghi nhận từ source, chưa xác minh dữ liệu cloud. Chưa review chuyên môn N3, cloud Auth/refresh/concurrency/backup.
- Ảnh hưởng deploy/DB: chỉ file local; hash byte migration thay đổi nhưng không phải yêu cầu apply lại. Không commit/push/merge/deploy/rewrite Git. Không có issue Next mới cần feedback trong lượt này; không gửi báo cáo cũ lại.
- Bước đầu phiên sau: đọc STATUS/PROJECT_HISTORY/REPOSITORY_REVIEW và git diff; review nội dung/phát hiện SQL riêng, preflight trên DB test trước migration mới; xác minh cloud rồi mới Preview/production theo quyền được cấp.
