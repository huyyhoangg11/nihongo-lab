# Lịch sử phát triển Nihongo Lab

Tái dựng ngày 04/11/2026, Asia/Bangkok. Nguồn: `git log`, `git show --stat`/nội dung commit, working tree, source/tests và CHANGELOG. Ngày commit không chứng minh thời điểm deploy/apply SQL. Git hiện chỉ có 5 commit tới `d7ac2a0`; phần MVP sau merge vẫn chưa commit. Vì vậy không gán hash hay ngày commit cho phần working tree.

## 1. Khởi tạo ứng dụng — 01/11/2026

**Mục tiêu:** dựng nền web để Hoang học Next.js/TypeScript và phát triển công cụ ôn N3.

**Công việc và file:** commit `5a20a15` lúc 03:38:37 +07 khởi tạo Next App Router, TypeScript, Tailwind, `src/app/page.tsx`, layout/CSS, favicon, static SVG, package/lock, `.nvmrc`, `next.config.ts`, ESLint và tsconfig. `git show 5a20a15:package.json` xác nhận Next 16.4.3 và React 19.3.0 đã có từ đầu.

**Lý do:** dùng một project Next cho frontend và server, phù hợp mục tiêu chưa cần backend riêng. Config khởi tạo đã có Cache Components, partialPrefetching, agentFeedback và Tailwind/Turbopack; các phiên sau cần giữ và đọc docs đúng bản.

**Kết quả/bằng chứng:** có skeleton có thể phát triển tiếp. Theo bàn giao, starter từng chạy local, push GitHub và deploy Vercel; riêng commit không chứng minh các thao tác cloud đó thành công.

**Kiến thức:** App Router dùng quy ước tên page/layout/route; package.json khai báo nhu cầu dependency, lockfile ghi bản giải quyết cụ thể; `.nvmrc` ghi major Node 24.

**Giới hạn/lỗi:** lúc này chưa Supabase, auth hoặc nghiệp vụ. Không có bằng chứng lỗi riêng của giai đoạn này trong Git; không suy diễn.

## 2. Thiết kế dữ liệu và đóng quyền mặc định — 02/11/2026

**Mục tiêu:** bảo vệ tính nhất quán dữ liệu trước khi mở truy cập web.

**Công việc:** commit `2214580` lúc 16:38:06 +07 thêm `db/migrations/0001_initial.sql`: tám bảng, FK/UNIQUE/CHECK, index; RLS cả tám; REVOKE quyền PUBLIC/anon/authenticated.

**Lý do:** PostgreSQL phù hợp kiến thức SQL sẵn có. FK ghép buộc option thuộc câu và câu thuộc bộ; constraints không để client tạo dữ liệu liên kết sai. Quyền mở dần theo nhu cầu, tránh public answer_keys.

**Kết quả/bằng chứng:** schema có trong commit, kiểm lại bằng source hiện tại; tests PGlite hiện apply được. Theo bàn giao, SQL đã chạy trên Supabase qua DataGrip và RLS true cả tám; chưa có catalog cloud độc lập trong lượt 04/11.

**Kiến thức:** CHECK giới hạn miền, UNIQUE/PK tạo index, FK ghép bảo vệ quan hệ; GRANT và RLS là hai lớp khác nhau. Position 1–4 không tự đảm bảo đủ bốn options.

**Giới hạn/lỗi:** chưa profile trigger, owner policies, chấm hoặc snapshot. Không có migration runner/history ledger được chứng minh. Hiển thị “SSL no” ở DataGrip pooler được bàn giao nhưng chưa xác định nguyên nhân; không dùng nó để tắt TLS.

## 3. Mở đọc metadata published và seed demo — 02/11/2026

**Mục tiêu:** thử quyền đọc tối thiểu mà không để draft xuất hiện.

**Công việc:** commit `7876e8d` lúc 16:55:13 +07 thêm migration 0002 và seed demo 0001. Cấp USAGE schema/SELECT practice_sets; policy lọc status published. Seed hai UUID cố định: một published, một draft; ON CONFLICT DO NOTHING.

**Lý do:** dùng dữ liệu đối chứng published/draft để kiểm quyền theo vai trò, chưa cần mở câu hỏi/đáp án. Seed idempotent tránh trùng ID khi nhập lại, nhưng không đồng nghĩa tự cập nhật dữ liệu cũ.

**Kết quả/bằng chứng:** hai file trong commit; theo bàn giao, SET LOCAL ROLE anon trả một bộ. Ngày 02/11 có ghi nhận production API trả đúng demo published; điều đó không chứng minh draft vẫn tồn tại trên cloud.

**Kiến thức:** chạy query dưới admin có thể bỏ qua lớp quyền cần kiểm. Cần thử anon/authenticated, không chỉ xem dữ liệu trong DataGrip.

**Giới hạn:** demo published chưa có câu. Flag published chưa tương đương sẵn sàng làm bài; hạn chế này được xử lý bằng ready ở giai đoạn MVP.

## 4. Kết nối Supabase, API và merge baseline — 02/11/2026

**Mục tiêu:** nối web tới dữ liệu thật và xác minh runtime.

**Công việc:** commit `8c48241` lúc 17:40:41 +07 thêm Supabase JS, client anonymous `src/lib/supabase/public.ts`, API `/api/practice-sets`, `.env.example` và whitelist mẫu env trong Gitignore. API thời điểm đó đọc bảng practice_sets trực tiếp, dùng connection, order title, JSON/no-store cho success. Commit merge `d7ac2a0` lúc 18:02:37 +07 gộp PR #1 từ feat/database-schema.

**Lý do:** App Router Route Handler làm server API, không thêm backend riêng. Anonymous client không persist session dùng cho metadata public; Supabase RLS quyết định dòng được đọc.

**Kết quả/bằng chứng:** `git show 8c48241:src/app/api/practice-sets/route.ts` xác nhận API baseline; CHANGELOG ngày 02/11 ghi local/remote main khớp d7ac2a0 và curl production lúc 18:23 +07 trả 200/no-store/một demo. Ngày 04/11 chưa kiểm lại remote/cloud.

**Lỗi theo bàn giao:** API 404 do route; fetch failed do URL lặp https://; Preview thiếu env vì chỉ đặt Production. Bàn giao nói đã sửa env và redeploy Preview. Không có log độc lập/URL Preview trong repo để tái xác nhận. HMR cross-origin LAN là chuyện riêng với DB; không đánh đồng nguyên nhân.

**Kiến thức:** build/deploy xanh không đủ chứng minh query runtime hay quyền. Env local/Preview/Production cấu hình riêng; branch không tự tách DB.

**Giới hạn:** Git dừng ở baseline này. Không được mô tả code auth/chấm hiện tại như đã nằm trong merge commit.

## 5. Tài liệu, UI đầu tiên và luồng MVP local — nhật ký 02/11/2026

**Mục tiêu:** có luồng đầy đủ để thử trước khi trau chuốt giao diện; để phiên sau tiếp nối được.

**Công việc/file:** tạo nhánh feat/practice-ui, AGENTS và bộ docs; thay starter bằng danh sách N3 có loading/error/empty/retry. Tách `readPublishedN3Sets` dùng chung API/page. Thêm login/actions, auth/confirm, proxy/session client, history, attempts/[id], Shell/StartForm. Thêm migration 0003, JSON 30 câu và seed N3, generator, demo fixture, tests SQL/browser.

**Quyết định và lý do:**

- Xác minh user bằng getUser trong server; DB dùng auth.uid, không tin user_id/điểm client.
- RPC SECURITY DEFINER có search_path rỗng và owner checks; nội bộ bị revoke EXECUTE. Chỉ GRANT SELECT cột metadata attempts, che snapshot chứa key.
- Snapshot lưu đề/options/key/explanation lúc bắt đầu để sửa đề không thay lịch sử; luồng mới dùng answers_snapshot, giữ attempt_answers cũ nhưng không ghi vào đó.
- Start có advisory lock và unique partial cho một lượt đang làm; submit dùng FOR UPDATE và transaction, đã nộp thì trả kết quả cũ.
- Demo dùng PGlite tạm + Auth giả lập để học UI mà không làm thay đổi cloud. Nội dung JSON không được import vào frontend.

**Kết quả/bằng chứng:** source/tests trong working tree; CHANGELOG ghi build/lint qua, 10 SQL tests và 8 browser tests qua; đã xem screenshot desktop/mobile, demo smoke chọn một câu trả 1/10. Browser test dùng fixture, không phải hai tài khoản Supabase thật. Không có commit mới cho giai đoạn này.

**Lỗi có nhật ký:** build báo EPERM; khi môi trường cho bind socket rồi chuyển cache .next cũ, build qua (quan sát workaround, chưa chứng minh root cause). Test browser bắt Date.now lúc auth prerender, đã thêm connection trước tạo client. Selector role=alert trùng Next route announcer, đã thu hẹp selector test. Không options tạo JSON null gây lỗi array length, đã đổi aggregate về [] và thêm test. Đây là sửa của phiên 02/11, không phải sửa logic trong lượt định dạng 04/11.

**Kiến thức:** Suspense và request-time data; session cookie cần xác minh; snapshot giống giữ nội dung hóa đơn tại thời điểm phát sinh; khóa transaction và idempotence; mock Auth giúp thử UI nhưng không chứng minh JWT/email/refresh thật.

**Giới hạn:** 0003/seed N3 chưa có bằng chứng apply cloud; chưa test concurrent connections thật. Nội dung tự biên soạn chưa giáo viên thẩm định N3. Chưa lưu nháp, password reset/resend UI, phân trang, backup/restore hay CI migration. Fixture signup không gửi email.

## 6. Rà soát SQL, Git và tài liệu — 04/11/2026

**Mục tiêu:** dễ đọc, dễ học và có hồ sơ bằng chứng, không mở rộng tính năng/UI.

**Công việc:** format 3 migration và seed demo, giữ token/case/comment/literal và cả 7 thân hàm $$ nguyên vẹn; giữ seed N3 sinh tự động. Viết README đầy đủ, PROJECT_HISTORY và REPOSITORY_REVIEW; cập nhật các docs vận hành; thêm ignore cache/log/editor recovery có phạm vi cụ thể. Không xóa file, bỏ theo dõi hoặc sửa Git history.

**Lý do:** SQL apply thủ công dễ bị sửa nhầm; phải phân biệt whitespace với nội dung quoted. Báo cáo cần phân biệt lịch sử commit và working tree. Không có Graphify khả dụng trong PATH/tool/skill ở các vị trí đã kiểm, nên đối chiếu imports/RPC/scripts trực tiếp, không đoán lệnh hay cài lại.

**Kết quả/bằng chứng:** [REPOSITORY_REVIEW](REPOSITORY_REVIEW.md) ghi số token, hash và audit file. Lint qua. `npm test` trong sandbox chỉ hiện một file pass; chạy ngoài sandbox mới hiện đủ **10/10** ca qua. Không chạy build/browser lại vì không sửa app/dependency/config Next; kết quả gần nhất của chúng vẫn là 02/11.

**Kiến thức:** Gitignore không bỏ theo dõi file đã tracked và không xóa lịch sử; token equality khác bỏ tất cả whitespace; thời điểm kiểm thử phải gắn với môi trường và phạm vi.

**Giới hạn:** không kết nối DB cloud, không xác nhận deployment mới, không khẳng định secret scan bằng pattern là chứng minh tuyệt đối. Không commit/push/merge/deploy trong lượt này.

## Tính năng và trạng thái hiện tại

| Tính năng | Code | Kiểm chứng local | Cloud |
| --- | --- | --- | --- |
| Metadata published/draft baseline | Commit 8c48241 | SQL tests | API production đã ghi nhận 02/11 |
| Danh sách ready + UI mới | Working tree | Browser 02/11, SQL 04/11 | Chưa xác minh |
| Auth/profile | Working tree | Trigger/RLS 04/11; login/logout fixture 02/11 | Email/refresh chưa xác minh |
| 30 câu | JSON/seed | Cấu trúc 04/11 | Chưa xác minh apply; chưa review giáo viên |
| Làm/chấm/snapshot | SQL/actions/quiz | SQL 04/11, UI 02/11 | Chưa kiểm RPC/đồng thời thật |
| Lời giải/lịch sử | RPC/page | Ownership và snapshot 04/11, UI 02/11 | Chưa xác minh |
| Backup/restore, CI migrations | Chưa thấy triển khai | Chưa kiểm | Chưa xác minh |

## Kiến trúc ngắn

```mermaid
flowchart LR
  Browser --> Next[Next pages / Server Actions]
  Next --> Auth[Supabase Auth]
  Next --> RPC[RPC: list / start / get / submit]
  RPC --> DB[(PostgreSQL: owner checks + snapshot)]
  Next --> History[SELECT metadata + owner RLS]
  History --> DB
  JSON[Content JSON] --> Generator[Seed generator]
  Generator --> SQL[SQL file]
```

SQL file phải được người vận hành apply; mũi tên generator không có nghĩa tự chạy cloud.

## Vấn đề và thứ tự tiếp theo

1. Review phần MVP chưa commit và nội dung N3; giữ baseline test rõ ràng. Hai ngày lịch sử Git không đủ mô tả mọi thao tác từng diễn ra trên cloud.
2. Xác định DB test riêng, preflight/apply **file chưa áp dụng**, cấu hình Email/SiteURL, kiểm hai user thật, refresh và concurrent submission.
3. Giải quyết các giới hạn đã biết: lượt legacy không snapshot; xác minh thứ tự câu ổn định trong get_attempt; soát nghiệp vụ trước phát hành. Chi tiết phát hiện ở REPOSITORY_REVIEW, chưa sửa trong lượt format.
4. Sau review và quyền phù hợp: commit/push/Preview, test runtime rồi mới merge/deploy Production. Mốc mong muốn 05/11 và hạn 09/11 vẫn là mục tiêu, không phải bằng chứng đã hoàn thành.

<a id="ui-desktop-first-2026-11-21"></a>

## 20–21/11/2026 — Khung UI desktop-first (chưa commit)

Chuyển chi tiết từ STATUS khi tinh gọn tài liệu ngày 21/11. Kết quả dưới đây thuộc lượt triển khai UI trước; lượt tài liệu chỉ đối chiếu source và artifact, không chạy lại kiểm thử. Không suy ra trạng thái cloud. Tiến độ hiện hành ở [TASKS](TASKS.md).

Cập nhật 21/11/2026 (Asia/Bangkok). Mức bằng chứng: code và local test; cloud chưa xác minh lại.

### Phiên hiện tại: A — giao diện

- Khung UI có token đỏ/trắng ấm, font hệ thống, focus/reduced motion, điều hướng chung trong Suspense.
- Từ 768px: sidebar trái 240px kiểu macOS, nội dung chừa khoảng bên trái. Dưới 768px: header và tab bar dưới có safe area.
- Skill nihongo-lab-ui và reference đã chuyển sang desktop-first; đã bỏ mô tả cũ về Geist/focus teal.
- Panel lời giải bên phải trên desktop, bottom sheet trên mobile mới là quy tắc thiết kế; chưa triển khai màn hình kết quả mới (A4).
- A2–A6 còn chờ: danh sách, quiz, kết quả, lịch sử, đăng nhập/đăng ký. Chưa hoàn tất phiên A hoặc MVP production.
- Không đổi SQL, auth, chấm điểm hay dependency. Giữ các thay đổi có sẵn, gồm docs/TASKS.md; chưa commit/deploy.

### Kiểm chứng lượt 21/11

| Kiểm tra | Kết quả | Giới hạn |
| --- | --- | --- |
| npm run lint | exit 0 | Kiểm source local |
| npm run test:ui | 14/14 đạt khi chạy lại | PGlite/Auth fixture; không phải cloud |
| npm run build | exit 0 khi chạy lại | Compile, TypeScript, prerender; không chứng minh production runtime |
| Skill quick_validate | đạt | Cấu trúc/frontmatter |
| Ảnh và responsive | Đã chụp/xem 1280, 1440, 390 và ranh giới 767/768px | Chromium giả lập; chưa thiết bị iOS thật |

Ảnh: test-results/desktop-first/ (gitignored, bị thay thế khi chạy lại UI tests).
CLI Next 16.4.3 cảnh báo bảo mật và dừng lần đầu; retry chạy được, chưa nâng dependency hoặc xác minh bản vá.
Screenshot dùng caret: initial để tránh Playwright tự thêm style caret lên input khi chụp; lượt test cuối không thấy cảnh báo hydration đã xuất hiện ở phiên trước.
Không chạy lại npm test database trong lượt này vì không thay SQL/nghiệp vụ. Bằng chứng SQL 10/10 ngày 04/11 là lịch sử.

### Lõi và cloud

- Code hiện có: danh sách N3 → auth → làm bài → chấm SQL → điểm/lời giải → 50 lượt lịch sử.
- 3 bộ × 10 câu tự biên soạn; cần người có chuyên môn rà nội dung/độ khó.
- Migration 0003 + seed N3 có bằng chứng local; chưa có bằng chứng apply cloud. Baseline 0001/0002 cloud chỉ theo bàn giao/kiểm tra cũ.
- Chưa xác minh email/JWT/refresh, hai tài khoản thật, concurrency nhiều kết nối, Preview/Production mới, backup/restore.
- Còn thiếu lưu nháp, quên mật khẩu/resend, phân trang lịch sử, công cụ soạn đề. Các phát hiện legacy snapshot/thứ tự câu vẫn chờ review riêng.

### Tiếp theo

Tiếp tục A2 trong lượt riêng theo yêu cầu người dùng; A4 dùng panel phải từ 768px và bottom sheet dưới 768px.
Đọc AGENTS.md, skill, mục phiên hiện tại của TASKS và tài liệu vùng tác động; giữ thay đổi chưa commit.
Lịch sử chi tiết: CHANGELOG.md, PROJECT_HISTORY.md và REPOSITORY_REVIEW.md; không dùng kết quả cũ thay trạng thái cloud hiện tại.

Đối chiếu artifact: test-results/.last-run.json ghi passed, không có failedTests; ảnh 1440/390/767/768 còn tồn tại tại test-results/desktop-first/. Artifact gitignored có thể bị xóa khi test lại; JSON này không tự chứng minh số test hoặc lint/build. Các số liệu 14/14, lint/build exit 0 dựa trên log lượt UI và CHANGELOG. Chỉ A1 được tick; A2–A7 chưa đủ bằng chứng hoàn tất.
