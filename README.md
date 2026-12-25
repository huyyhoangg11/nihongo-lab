# Nihongo Lab

Nihongo Lab giúp người học tiếng Nhật ôn JLPT N3 qua các bộ trắc nghiệm ngắn, nhận điểm và giải thích sau khi nộp, theo dõi lịch sử cá nhân. Đây cũng là project học Next.js/TypeScript và quản lý PostgreSQL của Hoang.

**Trạng thái ngày 04/11/2026:** đã viết luồng MVP và có bằng chứng kiểm thử local. Chưa có bằng chứng triển khai migration 0003, nội dung N3 và Auth mới lên Supabase/Preview/Production. Không coi các file có trong repo là bằng chứng tính năng đã chạy trên cloud. Xem [STATUS](docs/STATUS.md) để bắt đầu phiên tiếp theo.

## Chạy thử nhanh

Cần Node 24 (`.nvmrc`), npm và terminal tại thư mục project. Phiên bản CLI kiểm chứng: Node 24.22.2, npm 11.19.1.

```bash
npm ci
npm run demo
```

Mở http://127.0.0.1:3100, đăng nhập `test@example.com` / `testpass123`. Đây là tài khoản fixture công khai, chỉ dùng local. Demo chạy Next.js với PostgreSQL PGlite trong bộ nhớ, Auth/PostgREST giả lập; không cần đọc hoặc ghi Supabase cloud. Dữ liệu mất khi dừng. Đăng ký demo không gửi email hay tạo tài khoản thật. Nhấn Ctrl+C để dừng; cổng 3100 và 54339 cần trống.

Để sửa UI: bắt đầu ở `src/app/page.tsx`, `src/components/`, `src/app/attempts/[id]/quiz.tsx` và `src/app/globals.css`. Luồng chấm điểm nằm trong SQL, không nằm trong component.

## Chạy với Supabase thật

1. Cài dependency bằng `npm ci`.
2. Tạo file local từ mẫu:

   ```bash
   cp .env.example .env.local
   ```

   Nếu `.env.local` đã tồn tại, giữ file hiện có, không copy đè. Mẫu trong repo để giá trị trống.
3. Điền hai biến sau trong `.env.local` bằng cấu hình project của bạn:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```
4. Làm preflight/apply SQL và cấu hình Email Auth theo [SETUP](docs/SETUP.md). App mới cần RPC trong migration 0003; cloud chỉ có 0001/0002 sẽ chưa chạy được danh sách mới.
5. Dừng demo nếu đang dùng và chạy:

   ```bash
   npm run dev
   ```

Mở http://localhost:3000. Để chạy bản production **trên máy local**:

```bash
npm run build
npm start
```

Layout hiện dùng font hệ thống, build không còn tải Google Fonts. `npm start` không deploy lên Vercel.

| Biến | Tác dụng | Nơi cấu hình |
| --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Địa chỉ API của project Supabase | `.env.local`; Vercel Preview và Production riêng |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Public API key, quyền dữ liệu vẫn do GRANT/RLS/RPC quyết định | `.env.local`; Vercel Preview và Production riêng |
| GEMINI_API_KEY (+ `GEMINI_MODEL`, hoặc `AI_PROVIDER=openai` + `AI_*`) | Khóa AI, **chỉ server**, không tiền tố NEXT_PUBLIC_ | `.env.local`; Vercel Preview và Production riêng (xem docs/RELEASE.md) |

Không cần service role cho luồng app này. Không commit `.env.local`; không đưa secret vào biến `NEXT_PUBLIC_*`. Env local không tự đồng bộ lên Vercel; thay env Vercel cần deployment mới. Nhánh Git/Preview không tự tạo database riêng.

## Phạm vi và tình trạng tính năng

| Phần | Code hiện có | Bằng chứng / giới hạn |
| --- | --- | --- |
| Danh sách published N3, loading/error/empty/retry | `/`, API metadata và RPC list | Browser fixture desktop/mobile đã qua ngày 02/11 |
| Đăng ký/đăng nhập/đăng xuất/profile | SSR cookie, getUser, trigger/backfill | Login/logout fixture đã thử; email/refresh cloud chưa kiểm chứng |
| 3 bộ × 10 câu, bốn lựa chọn và giải thích | JSON nguồn và seed N3 | Test cấu trúc; cần rà chuyên môn mức N3 trước phát hành rộng |
| Bắt đầu/làm bài/nộp/chấm | Server Actions + SQL RPC transaction | SQL test hai user, sai option, điểm giả, nộp lại; chưa test race nhiều kết nối cloud |
| Snapshot và lời giải sau nộp | Cột riêng tư trong attempts, RPC có owner check | SQL test sửa đề không đổi kết quả; không cấp đọc answer_keys |
| Lịch sử cá nhân | `/history`, owner RLS | Fixture kiểm luồng; 20 lượt/trang, tổng và số đã nộp bằng count |
| Preview/Production mới | Chưa xác minh | Lần kiểm production 02/11 chỉ xác nhận API baseline trả demo |

MVP ưu tiên luồng hoàn chỉnh và nội dung đúng. Lựa chọn tự lưu nháp (migration 0005); có quên mật khẩu/gửi lại xác nhận và làm thử ẩn danh (cần cấu hình Supabase, chưa kiểm cloud). Chưa có công cụ soạn đề, backup/restore được xác minh hoặc CI migration. AI/OCR/nghe/flashcard/lập lịch học/tiếng Anh để sau MVP; tự luận nếu có chỉ là luyện bổ sung, không gọi là phần thi viết JLPT chính thức.

## Công nghệ và kiến trúc

Phiên bản từ `package-lock.json`: Next.js 16.4.3, React 19.3.0, TypeScript 5.9.3, Tailwind 4.3.3, Supabase JS 2.118.0, Supabase SSR 0.12.7; kiểm thử PGlite 0.5.14 và Playwright 1.64.1. PostgreSQL cloud do Supabase quản lý, chưa kiểm phiên bản server. Không tự nâng major để khắc phục lỗi.

- Frontend App Router: Server Components hiển thị dữ liệu, Client Components giữ state form/quiz.
- Server Next.js: xác minh user bằng Supabase Auth, quản lý cookie, xử lý actions và gọi RPC bằng token user.
- Supabase: Auth quản lý tài khoản; PostgreSQL kiểm quyền và chấm bài trong transaction. Không cần backend riêng.
- Vercel: hosting Next.js, kết nối repo GitHub theo bàn giao; dashboard env/branch settings chưa được kiểm lại trong lượt rà soát này.

```mermaid
flowchart LR
  UI[Browser / UI] --> Next[Next.js: page + actions]
  Next --> Auth[Supabase Auth / getUser]
  Next --> RPC[SQL RPC / auth.uid + owner check]
  RPC --> DB[(PostgreSQL / snapshots)]
  DB --> RPC
  RPC --> Next
  Next --> UI
```

Trang danh sách và API dùng chung `readPublishedN3Sets` → `list_practice_sets` (timeout 10 giây). SQL lọc N3/published và kiểm `ready`; bộ demo chưa đủ câu nên không mở bài. Khi bắt đầu, server gọi `start_attempt`; DB lưu bản sao đề/đáp án. `get_attempt` ẩn key/giải thích trước nộp. `submit_attempt` khóa lượt, kiểm lựa chọn, tính điểm và lưu một lần. Lịch sử chỉ đọc metadata của chủ sở hữu. Chi tiết [ARCHITECTURE](docs/ARCHITECTURE.md).

`next.config.ts` đang bật Cache Components, partialPrefetching và agentFeedback; CSS qua Tailwind/Turbopack. Dữ liệu request được đặt trong Suspense; không ghi đè cấu hình khi sửa UI.

## Cấu trúc chính

```text
src/
  app/                 Trang /, login, history, attempts; API và Auth callback
  components/          Shell điều hướng, form bắt đầu
  lib/supabase/        Anonymous client và SSR session client
  lib/practice/        Xác minh user và kiểu dữ liệu lượt làm
  lib/practice/        Kiểu, requireUser và đọc danh sách bộ bài
  proxy.ts             Refresh session cho các đường dẫn riêng tư
content/               practice/ (đề có đáp án, không import vào UI), lessons/ (bài từ vựng/Kanji/ngữ pháp); kiểm bằng npm run content:check
db/migrations/         SQL cấu trúc và quyền, thứ tự 0001 → 0002 → 0003 → 0004
db/seeds/              Seed demo viết tay; seed N3 sinh tự động
scripts/               Demo, API/Auth fixture, generator seed
tests/                 Test PostgreSQL và test browser desktop/mobile
public/                Static assets (đã xóa SVG starter không dùng)
docs/                  Vận hành, kiến trúc, DB, nhật ký, lịch sử và học tập
AGENTS.md              Quy tắc cộng tác và cập nhật báo cáo
```

## Database và migration

Có 8 bảng: `profiles`, `practice_sets`, `questions`, `question_options`, `answer_keys`, `practice_set_questions`, `attempts`, `attempt_answers`. FK ghép giới hạn option đúng câu/câu đúng bộ; CHECK/UNIQUE bảo vệ miền dữ liệu. Luồng mới lưu nội dung và lựa chọn trong snapshot trên `attempts`; `attempt_answers` vẫn giữ schema cho dữ liệu cũ, không được RPC mới ghi.

| File | Vai trò | Trạng thái apply có bằng chứng |
| --- | --- | --- |
| 0001_initial.sql | 8 bảng, constraints/index, bật RLS, revoke quyền web | Cloud theo bàn giao; local test |
| 0002_practice_sets_read_policy.sql | SELECT metadata published cho anon/authenticated | Cloud theo bàn giao; baseline API từng chạy; local test |
| 0003_auth_practice.sql | Profile, owner policies, grants theo cột, snapshot/RPC | Local test; cloud chưa có bằng chứng apply |
| 0004_content_model.sql | levels/lessons/items, RLS, đồng bộ từ practice_sets | Local test (PGlite); chưa apply cloud |
| Seed 0001 | Một demo published và một draft | Cloud theo bàn giao; local test |
| Seed 0002 N3 | 30 câu từ JSON | Local test; cloud chưa có bằng chứng apply |

Apply thủ công bằng DataGrip: xác định đúng project, kiểm tra hiện trạng, review SQL rồi chạy **file mới chưa apply**. Chỉ DB trống mới bắt đầu từ 0001; không chạy lại migration cũ trên cloud đang dùng. Không thấy migration runner/checksum ledger trong repo. Nếu môi trường ngoài repo có checksum, cần đối chiếu trước khi dùng các migration đã được định dạng. Xem [DATABASE](docs/DATABASE.md) và [SETUP](docs/SETUP.md) để thực hiện preflight.

Anon đọc metadata published; authenticated chỉ đọc profile/lịch sử của mình và gọi RPC theo owner. Các cột snapshot có key không được GRANT SELECT. Không mở answer_keys; không tắt RLS để chữa lỗi quyền.

`npm run seed:generate` kiểm `content/` rồi sinh lại `db/seeds/0002_n3_starter.sql`, `0003_lessons.sql` và `0004_kanji_strokes.sql`, **không apply DB**. Seed dùng ON CONFLICT DO NOTHING nên sửa JSON không cập nhật bản ghi đã tồn tại. File seed sinh tự động được giữ nguyên trong lượt format SQL này.

## Màn hình và API

| Đường dẫn | Chức năng |
| --- | --- |
| `/` | Danh sách N3 và bắt đầu/tiếp tục bộ ready |
| `/login`, `/login/recover`, `/login/reset` | Đăng nhập/đăng ký, làm thử, quên mật khẩu/gửi lại xác nhận, đặt mật khẩu mới |
| `/history` | Hồ sơ cơ bản, đăng xuất, lịch sử phân trang 20 lượt |
| `/attempts/[id]` | Làm bài khi in_progress; điểm/lời giải khi submitted |
| `/study`, `/lessons/[id]`, `/kanji/[character]`, `/search`, `/progress` | Bài học (từ vựng, Kanji, ngữ pháp), chi tiết Kanji + thứ tự nét, tra cứu, tiến độ; nút Furigana ở thanh bên |
| `GET /api/practice-sets` | JSON `{data}` metadata/ready; lỗi chung HTTP 500; no-store |
| `GET /auth/confirm` | Xác nhận token_hash với type=email rồi redirect cố định |

Bắt đầu/nộp bài là Server Actions, không có REST endpoint `/api/submit` riêng. Chi tiết redirect/email template ở [SETUP](docs/SETUP.md).

## Kiểm thử

Các script thật trong `package.json`:

| Lệnh | Tác dụng |
| --- | --- |
| `npm run dev` | Next dev (thường cổng 3000) |
| `npm run demo` | Fixture local + Next dev cổng 3100 |
| `npm run lint` | ESLint, không phải next lint |
| `npm test` | Kiểm SQL/content trên PGlite tạm |
| `npm run test:ui` | Playwright desktop và mobile với fixture |
| `npm run build` | Production build, gồm TypeScript |
| `npm start` | Phục vụ bản build local |
| `npm run content:check` | Kiểm schema dữ liệu `content/` |
| `npm run seed:generate` | Kiểm rồi sinh seed N3 + bài học |

Trước browser test, cài browser nếu thiếu bằng `npx playwright install chromium`, dừng demo trên cổng 3100/54339 rồi chạy `npm run test:ui`. Tests không apply cloud. Kết quả và ngày chạy ghi trong [STATUS](docs/STATUS.md), [CHANGELOG](docs/CHANGELOG.md); không dùng kết quả fixture thay xác minh email/JWT/PostgREST/race cloud.

## Git và deploy

Repo: https://github.com/huyyhoangg11/nihongo-lab — production: https://nihongo-lab-nine.vercel.app/.

`main` là production theo bàn giao; hiện làm việc trên `feat/practice-ui`. Phần MVP mới vẫn chưa commit tại lượt rà soát 04/11. `git status`/`git diff` giúp phân biệt phần đã commit với working tree. Review file/env và chạy checks trước khi tạo commit/PR; không force push hoặc tự ghi đè thay đổi local.

Sau khi được phép push, kiểm Preview runtime với env Preview; xác minh SQL và email trên DB test. Merge/deploy production cần quyền riêng. Nhánh Preview có thể dùng chung Supabase production: thay branch không tách dữ liệu. Build thành công không chứng minh runtime permission thành công.

## Chẩn đoán nhanh

| Hiện tượng | Kiểm tra |
| --- | --- |
| API 404 | Đúng route `src/app/api/practice-sets/route.ts` và URL `/api/practice-sets` |
| fetch failed / DNS | URL đúng một `https://`, host và quyền mạng; không in key |
| Local chạy, Preview lỗi | Env Preview có đủ hai tên biến, deployment đã nhận env mới chưa |
| App mới báo không tải được danh sách | Migration 0003/RPC đã apply đúng DB chưa; kiểm server log và quyền, không tắt RLS |
| Demo không bắt đầu | `ready=false` do chưa có/thiếu nội dung; published không đồng nghĩa ready |
| Cookie/email không quay về local | SiteURL, redirect allow list, template confirm và môi trường đang dùng |
| Port already in use | Dừng đúng dev/demo process trước khi mở lại hoặc chạy test UI |
| Turbopack EPERM / font build lỗi | Kiểm quyền process/port và mạng; lần 02/11 chuyển cache cũ rồi build qua, chưa chứng minh nguyên nhân tổng quát |

## Báo cáo và roadmap

Ưu tiên tiếp: rà nội dung N3 → preflight/apply trên DB test và test hai tài khoản thật → review/Preview → production sau phê duyệt. Mốc mong muốn 05/11/2026, hạn 09/11/2026; ngày rà soát 04/11 chưa quá hạn, nhưng test cloud vẫn còn.

- [STATUS](docs/STATUS.md): trạng thái gọn và điểm bắt đầu phiên sau.
- [PROJECT_HISTORY](docs/PROJECT_HISTORY.md): quá trình phát triển, bằng chứng và kiến thức đã học.
- [REPOSITORY_REVIEW](docs/REPOSITORY_REVIEW.md): kiểm SQL, Graphify, file/Git và giới hạn rà soát.
- [ARCHITECTURE](docs/ARCHITECTURE.md), [DATABASE](docs/DATABASE.md), [SETUP](docs/SETUP.md): thiết kế và vận hành.
- [CHANGELOG](docs/CHANGELOG.md), [LEARNING](docs/LEARNING.md): nhật ký append và ghi chú học tập.
- [AGENTS.md](AGENTS.md): mỗi phiên đọc báo cáo trước khi sửa, cập nhật sau thay đổi và đối chiếu source.
