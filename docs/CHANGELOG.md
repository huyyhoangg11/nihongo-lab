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

- 20/11/2026 (Asia/Bangkok): Cập nhật skill `.agents/skills/nihongo-lab-ui/` theo spec đỏ–trắng/iOS, tách bảng token vào reference, bổ sung kiểm tra ảnh desktop 1280px/mobile 390px; quick_validate và kiểm liên kết/giới hạn dòng đạt; chỉ sửa tài liệu skill và append dòng này, không sửa code ứng dụng, không chạy lint/build/test UI hoặc chụp ảnh.

## 21/11/2026 — Khung UI desktop-first
- Đổi globals.css: sidebar trái từ 768px, tab bar chỉ dưới 768px; cập nhật skill/reference, STATUS và ARCHITECTURE; panel phải/bottom sheet là quy tắc cho A4, chưa triển khai.
- Local: lint exit 0; test:ui 14/14, build exit 0 khi retry sau cảnh báo bảo mật Next CLI; quick_validate và diff check đạt. Ảnh 1280/1440/390 và 767/768px tại test-results/desktop-first/ đã xem; screenshot giữ caret ban đầu.
- Không đổi dependency/SQL/auth/chấm điểm; không chạy lại test DB hoặc kiểm cloud/deploy. Giữ thay đổi người dùng, gồm TASKS. Các bước A2–A6 còn chờ; chưa kết luận hoàn tất MVP.

## 21/11/2026 — Tinh gọn tài liệu và đối chiếu phiên A
- TASKS là nguồn tiến độ: tick A1 (code + local test/ảnh từ lượt UI trước), giữ A2–A7 chưa xong kèm mức bằng chứng; STATUS rút gọn, chi tiết cũ chuyển PROJECT_HISTORY.
- Chỉ đề xuất diff AGENTS ngoài BEGIN/END; chưa áp dụng. Giữ quy tắc bí mật/RLS/migration/deploy/quyền và mọi thay đổi người dùng.
- Kiểm source bằng rg, artifact hiện có, link/diff/giới hạn dòng; không chạy lại lint/build/test hoặc sửa code ứng dụng.

## 21/11/2026 — Áp dụng quy tắc đã duyệt
- Áp dụng đúng diff AGENTS ngoài BEGIN/END; giữ nguyên block Next và quy tắc bí mật/RLS/migration/deploy/quyền. STATUS cập nhật trạng thái đã áp dụng.
- Kiểm khớp diff đã duyệt, nội dung block, link skill và giới hạn STATUS; chỉ sửa tài liệu, không chạy app tests.

## 21/11/2026 — A2 trang chủ (local)
- Danh sách nhóm đỏ–trắng, skeleton/reduced motion, lỗi/rỗng/retry; StartForm giữ action/pending/error, thêm aria-busy và chevron. Tick A2; tiếp theo A3 khi được yêu cầu.
- Lint/build exit 0, test 10/10, UI liên quan 12/12 và toàn bộ 18/18; đã xem ảnh trang chủ 1440/390px tại `test-results/`; kiểm 767/768/1280px, bàn phím/pending và tương phản A2 ≥4,82:1.
- Sandbox EPERM cần quyền chạy local; build qua sau giữ cache cũ ở `/tmp` và tạo mới. Next CLI dừng nhiều lần vì cảnh báo bảo mật, retry đạt; chưa nâng dependency. Feedback chuẩn bị theo AGENTS, không tự gửi.
- Giữ thay đổi người dùng; không thêm dependency, đổi/apply SQL, commit/deploy; chưa kiểm Preview/Production, iOS thật hoặc Auth cloud.

## 21/11/2026 — A3 trang làm bài (local)
- Hàng radio chọn đỏ–trắng, progress và dialog xác nhận: panel phải ≥768px/bottom sheet mobile; focus/Escape/pending, số câu bỏ trống, giữ lựa chọn sau lỗi nộp bằng chặn native reset. Tick A3, tiếp theo A4.
- Lint/build exit 0; test 10/10; UI riêng A3 6/6 và toàn bộ 24/24. Đã xem ảnh quiz/confirmation 1440/390px tại `test-results/quiz-*/`; kiểm resize 767/768px, phím, lỗi/retry, nộp trắng, reduced motion; chữ/nền ≥4,82:1.
- CSS dev từng thiếu class mới, qua sau giữ cache Turbopack cũ ở `/tmp` và tạo lại; Next CLI cảnh báo bảo mật làm dừng build/dev, retry đạt. Lint chạy riêng UI sau va chạm thư mục artifact; feedback CSS theo AGENTS, không tự gửi.
- Không thêm dependency, đổi action/SQL, apply DB, commit/deploy; giữ thay đổi người dùng. Chưa kiểm Preview/Production/iOS thật/Auth cloud; chưa xử lý cảnh báo bảo mật Next.

## 21/11/2026 — A4 trang kết quả (local)
- Thêm Results sau trạng thái submitted: điểm server/count-up có reduced motion, trạng thái chữ + icon, panel phải/bottom sheet lời giải với focus/Escape/header đóng sticky. Trang attempts có skeleton và lỗi/retry; tick A4, tiếp theo A5.
- Lint/build exit 0; test 10/10; UI liên quan 14/14, toàn bộ 30/30. Đã xem ảnh results/explanation 1440/390px tại `test-results/results-*/`; kiểm 767/768px, viewport thấp, phím, điểm hỗn hợp/trắng/tối đa, lịch sử/reload, loading/lỗi/retry, HTML không lộ key/lời giải trước nộp.
- Giữ cache dev cũ ở `/tmp`, tạo cache mới theo workaround A3; sửa selector test lỗi trùng route announcer. Next CLI vẫn dừng do cảnh báo bảo mật; retry build/UI đạt, chưa nâng dependency. Không mở lại feedback trùng đã có ở A2/A3.
- Giữ thay đổi người dùng; không đổi action/SQL/auth, thêm dependency, apply DB, commit/deploy. Chưa kiểm Preview/Production/iOS thật/Auth cloud; bằng chứng chỉ local bằng fixture.

## 26/11/2026 — A5 lịch sử (local)
- Thiết kế lại trang lịch sử với tổng quan, grouped list, nhãn trạng thái, skeleton, lỗi/tải lại và empty state; thêm `tests/ui/history.spec.ts`. Nâng Next.js 16.4.3 → 16.4.6 do cảnh báo bảo mật CLI.
- Lint/build đạt, npm test 10/10, test:ui 32/32; đã xem ảnh 1440/390px tại `test-results/history-a5-{1440,390}.png`; kiểm resize 767/768/1280/1440px. Tick A5, tiếp theo A6. Chưa kiểm Preview/Production/iOS thật.

## 14/12/2026 — chore: gọn cấu trúc repo
- Gộp `lib/practice-sets` vào `lib/practice/sets.ts`; xóa 5 SVG starter không dùng; bỏ qua cache aider/tsbuildinfo.
- `scripts/lib/pglite.mjs` thay hai bản bootstrap trùng lặp (test + mock) và tự nạp mọi `db/migrations|seeds/*.sql` theo tên. npm test 10/10, lint/tsc đạt; không đổi SQL.

## 14/12/2026 — B1–B4 nền móng dữ liệu (local)
- Thêm ROADMAP, migration 0004 (levels/lessons/items + RLS + đồng bộ từ practice_sets), seed 0003, pipeline `content/` có validator (`npm run content:check`), `content/` tách practice/lessons.
- npm test 18/18 (thêm content-model 5 test, content 3 test), lint đạt. Không apply cloud; seed 0002 chỉ đổi dòng chú thích.

## 14/12/2026 — A6/A7 đăng nhập và rà soát khả năng truy cập (local)
- Thiết kế lại `/login`: thẻ, segmented Đăng nhập/Đăng ký, hiện/ẩn mật khẩu, giữ dữ liệu khi lỗi, panel tài khoản khi đã đăng nhập; tiêu đề trang theo route; phím 1–4 chọn đáp án; chữ phụ #6E5F61 và nhãn "Đang làm" đạt AA.
- `tests/ui/auth.spec.ts` (4 test × 2 viewport). Lint/build đạt, npm test 10/10, test:ui 40/40; ảnh login/signup 1440/390px. Không đổi SQL/action chấm. Chưa kiểm cloud/iOS/trình đọc màn hình.

## 14/12/2026 — B5–B8 lõi luyện tập (local)
- Migration 0005: `draft_answers`, `save_attempt_draft`, `validate_attempt_answers`; sửa `get_attempt` (ORDER BY theo snapshot) và `start_attempt` (nhận lượt cũ chưa có snapshot). UI tự lưu nháp; lịch sử 20 lượt/trang; `/login/recover`, `/login/reset`; làm thử bằng anonymous sign-in + nâng cấp tài khoản.
- Test: npm test 23/23 (PGlite: nháp, owner, snapshot), UI `core.spec.ts` 8 case. Fixture mock thêm recover/resend/verify/anonymous/phân trang. Chưa apply 0004/0005 cloud, chưa kiểm email/anonymous/CAPTCHA thật.

## 16/12/2026 — C1–C7 học hằng ngày (local)
- C1: `import-vocab.mjs` + 8.034 từ N5–N1 (323 bài) từ open-anki-jlpt-decks; seed 0003 sinh multi-row, bài từ vựng xếp sau bài luyện cùng cấp. Migration 0006: `study_cards`, `mistake_book`, `review_log`, `profiles.daily_goal`, trigger sổ lỗi sai, 11 RPC. UI: /today, /study, /lessons, /review, /mistakes, /search; nav 6 mục.
- Test: npm test 31/31 (study.test.mjs mới; content-model/content cập nhật cho dữ liệu thật), lint/tsc/build đạt, test:ui đủ bộ 68/68 (study.spec.ts 20). Phát hiện khi test: RPC đọc bài chạy invoker bị anon từ chối study_cards → đổi SECURITY DEFINER có lọc published. Giấy phép gốc tanos.co.uk chưa xác minh; chưa apply cloud/Preview.

## 17/12/2026 — D1–D6 Kanji, ngữ pháp, ghi chú, tiến độ, furigana (local)
- Migration 0007 (`kanji_strokes`, `item_notes`, `get_kanji/search_kanji/save_item_note/progress_overview`, mở rộng `get_lesson/list_lessons/enroll_lesson/due_cards`), seed 0004; import 2.211 Kanji N5–N1 + nét KanjiVG; 20 điểm ngữ pháp N5–N4; `/kanji/[character]`, `/progress`, ghi chú, nút Furigana, tra Kanji ở `/search`.
- Test: lint/tsc/build đạt, npm test 38/38, test:ui 82/82 (kanji.spec.ts mới). Phát hiện khi test: utility Tailwind đè rule ẩn furigana (chuyển ra ngoài @layer); form React 19 làm ô ghi chú quay về giá trị cũ sau khi lưu (đổi sang ô có điều khiển).
- Chưa apply cloud/Preview; giấy phép CC BY-SA (KanjiVG, KANJIDIC2) và nội dung ngữ pháp cần người xác nhận.

## 25/12/2026 — G1 Nguồn, điều khoản, riêng tư (local)
- Thêm `/sources`, `/terms`, `/privacy` và footer pháp lý ở layout (gộp footer trang chủ để không trùng `<footer>`); `tests/ui/legal.spec.ts`.
- Điều khoản/riêng tư là bản nháp, cần người phụ trách duyệt. Chưa kiểm Preview/Production.

## 25/12/2026 — E1–E8 AI Gemini (local)
- Migration 0008 (`ai_limits/usage/cache/drafts` + RPC), `src/lib/ai/core.ts`, Hỏi AI trong lời giải, panel Trợ lý AI (sửa câu viết, tạo 3 câu nháp), cảnh báo dữ liệu free tier, cập nhật /privacy; hộp thoại lời giải xoay vòng focus.
- Test: `ai-db.test.mjs` 8 + `ai.test.mjs` 12, `ai.spec.ts` 2 case; một lần gọi Gemini thật để kiểm provider. Chưa apply cloud/Preview.

## 25/12/2026 — F, H và phần code của G (local)
- Migration 0009; `/api/ocr`, `/ocr`, `/drafts`, `/my-sets`, `/sets`, `/community`, `/moderation`; nghe phát âm, tập viết Kanji, PWA, provider OpenAI-compatible, `/api/health`, `global-error`, `docs/RELEASE.md`, `scripts/ops/verify-rls.mjs`, smoke test Preview.
- Test mới: `private-sets.test.mjs` 10, `ai.test.mjs` +4, UI `private-sets/extras.spec.ts`. Header mobile gọn lại (Furigana rút nhãn). Chưa apply cloud/Preview.
