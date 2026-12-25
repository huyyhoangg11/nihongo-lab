# Kiến trúc

Cập nhật 21/11/2026 (Asia/Bangkok): bổ sung khung UI bước 1; kiến trúc dữ liệu/auth/chấm bài giữ nguyên. Các bằng chứng cloud bên dưới vẫn là lịch sử, chưa kiểm lại trong lượt UI.

## Stack đã kiểm chứng

`package-lock.json`: Next 16.4.3, React/React DOM 19.3.0, Supabase JS 2.118.0, TypeScript 5.9.3, Tailwind 4.3.3, ESLint 9.39.5. CLI local: Node v24.22.2, npm 11.19.1. App Router, TypeScript, alias `@/*` tới `src/*`. Không nâng dependency trong phiên này.

`next.config.ts` bật cacheComponents, partialPrefetching, experimental.agentFeedback; CSS dùng loader @tailwindcss/turbopack. Giữ nguyên config.

## Luồng request hiện tại

```mermaid
flowchart LR
  Browser --> Page[Next page: shell + Suspense]
  Page --> Read[readPublishedN3Sets]
  Client[GET /api/practice-sets] --> Route[Next route handler]
  Route --> Read
  Read --> Public[Anonymous Supabase client]
  Public --> RPC[SQL list_practice_sets: published + N3 + ready]
  RPC --> DB[(PostgreSQL)]
```

- Trang `/` là Server Component; `connection()` trong nhánh Suspense trì hoãn truy vấn tới request thật. Loading nằm trong shell; lỗi/empty được render rõ ràng; form GET thử lại tải request mới.
- Page gọi trực tiếp hàm đọc dùng chung, không fetch HTTP tới chính mình. Route giữ JSON `{data}` và `no-store` cả success/error.
- Helper gọi RPC `list_practice_sets` với timeout 10 giây. Lọc published/N3, order title và ready nằm trong SQL RPC, không còn `.eq` trực tiếp ở helper. RPC SECURITY DEFINER phải tự giới hạn dữ liệu; không coi owner RLS tự bảo vệ mọi truy vấn bên trong definer. Đọc bảng history/profile trực tiếp vẫn chịu GRANT theo cột + RLS.
- Auth SSR qua @supabase/ssr 0.12.7, cookie server và `src/proxy.ts` refresh bằng getUser. Không tin user từ cookie/getSession; requireUser xác minh với Auth trước thao tác. Proxy dùng private/no-store, matcher giới hạn trang tài khoản/lịch sử/lượt làm.
- Các trang riêng tư đặt connection trước client auth và nằm dưới Suspense, tránh đọc thời gian nội bộ thư viện khi prerender. Server Actions xử lý login/start/submit; Next kiểm Origin cho actions.
- Server gọi RPC với token người dùng, không dùng service role. PostgreSQL lấy auth.uid, kiểm owner và chấm trong transaction. Snapshot riêng trên attempts giữ đề/đáp án khi bắt đầu; get_attempt chỉ trả key/giải thích sau nộp. Không cấp SELECT cột snapshot.
- UI đơn giản: `/login`, `/history`, `/attempts/[id]`, `/auth/confirm`. Quiz giữ lựa chọn trong state và tự lưu nháp qua RPC `save_attempt_draft` (hàng đợi tuần tự, debounce 400ms; khôi phục từ `get_attempt`). History phân trang 20 lượt (`?page=`, count exact). Auth thêm `/login/recover`, `/login/reset`, làm thử bằng anonymous sign-in; `/auth/confirm` nhận email/signup/email_change/recovery với đích cố định. Start lặp dùng lại lượt đang làm.
- Danh sách dùng RPC list_practice_sets, ready kiểm đủ nội dung; demo không có câu không được bắt đầu. Cần migration 0003 trước chạy với cloud.

## Bản đồ thư mục

| Đường dẫn | Trách nhiệm |
| --- | --- |
| src/app/page.tsx | Danh sách N3, loading/error/empty |
| src/app/layout.tsx, globals.css | Ngôn ngữ, metadata, font, CSS |
| src/app/api/practice-sets/route.ts | API đọc metadata N3 |
| src/lib/practice/sets.ts | Truy vấn dùng chung cho page/API |
| scripts/lib/pglite.mjs | Khởi tạo PGlite + chạy mọi migration/seed theo tên file (dùng cho test và demo) |
| src/lib/supabase/public.ts | Client anonymous, không lưu session |
| db/migrations | SQL cấu trúc/quyền, apply thủ công |
| db/seeds | Seed demo viết tay và seed N3 sinh từ JSON |
| docs | Trạng thái, kiến trúc, DB, học tập, nhật ký |

## Cấu hình và hosting

Chỉ hai tên env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Local `.env.local` (gitignore); mẫu `.env.example`; Vercel có cấu hình riêng cho Production/Preview. Không ghi giá trị vào tài liệu. Public key dùng cùng RLS, không phải service role.

Vercel nối GitHub, main là production theo bàn giao. Branch/Preview không tự tạo database riêng. Không có bằng chứng CI migration/backup/restore. Từ bước UI 1, layout dùng font hệ thống Latin/Việt và Nhật; đã bỏ next/font/google, build không còn cần tải Geist từ Google.

Tham khảo: [Next Cache Components](https://nextjs.org/docs/app/getting-started/caching), tài liệu connection đi kèm Next 16.4.3 tại `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md`.

## Bản đồ bổ sung

- `src/lib/supabase/server.ts`, `src/proxy.ts`: cookie session; `src/lib/practice/user.ts`: xác minh user.
- `src/app/login`, `src/app/auth/confirm`: đăng nhập/đăng ký/đăng xuất/xác nhận email.
- `src/app/attempts`, `src/app/history`: thao tác làm bài và đọc lịch sử.
- `src/components`: Shell nội dung/tiêu đề, Navigation dùng chung và form bắt đầu; `src/app/globals.css`: token và class field/button để dễ thay UI.
- `content/{practice,lessons}/*.json` → `scripts/content/validate.mjs` (lỗi thì dừng) → `scripts/generate-seed.mjs` → seed SQL 0002/0003; không import JSON đáp án vào app/browser.
- `tests/database.test.mjs`: PostgreSQL PGlite 0.5.14 kiểm quyền/transaction/logic. `tests/ui`: Playwright 1.64.1 kiểm desktop/mobile với fixture; Auth giả lập, không thay test JWT/email thực tế.
- `npm run demo`: fixture PGlite tạm + Next dev cổng 3100, không cloud. Chi tiết ở SETUP.md.

Tham khảo Auth: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs). Phiên bản Next/React không nâng. Chưa deploy thay đổi.

## Nguồn đối chiếu và giới hạn review 04/11

Không có Graphify truy cập được trong PATH/tools/skill đã tìm. Sơ đồ là bản đồ thủ công từ source: page/API → read helper → public client → list RPC; actions → requireUser → session client → start/submit RPC; history → SELECT owner RLS. Generator chỉ ghi seed ra file; demo/test tự dựng PGlite tạm. Không có bước apply Supabase tự động trong scripts.

Repo không có vercel.json hoặc workflow .github được tìm thấy. Điều này không phủ nhận cấu hình dashboard Vercel ngoài repo. Phiên bản PostgreSQL cloud, env/deploy dashboard và trạng thái server demo hiện tại chưa xác minh lượt này. Lịch sử và giới hạn bằng chứng ở PROJECT_HISTORY/REPOSITORY_REVIEW.

## Khung UI — bước 1, 20/11/2026

- Root layout giữ lang/metadata, thêm viewport-fit=cover, skip link, header sticky trong mờ và Navigation. Navigation là Client Component dùng usePathname, được bọc Suspense với skeleton để hỗ trợ route động khi bật Cache Components.
- Cùng một nav có ba link Bộ bài/Lịch sử/Tài khoản: từ 768px xếp dọc trong sidebar trái 240px cố định, dưới 768px cố định dưới viewport. Nội dung desktop chừa chiều rộng sidebar cộng safe area trái. Tab hiện tại có aria-current, nền và gạch chân; trang attempts đánh dấu Bộ bài là vị trí trong luồng. Insets và khoảng chừa cuối nội dung giữ tab bar khỏi che nội dung.
- Hiệu ứng blur của header nằm trên pseudo-element để không biến header thành containing block của nav fixed trên mobile. Shell không còn nav riêng; trang chủ chỉ bỏ header trùng và nền cũ, chưa thiết kế lại danh sách.
- globals.css định nghĩa palette đỏ/trắng ấm, typography hệ thống, radius/shadow/easing bằng CSS variables và @theme của Tailwind v4. Các class dùng chung field/button/focus theo token, không có tailwind.config hay dependency mới. Reduced motion tắt shimmer/scale/thu nhỏ title; title thu nhỏ bằng scroll timeline khi trình duyệt hỗ trợ.
- Playwright dùng viewport desktop 1280×900, mobile 390×844; kiểm nav, vùng chạm, scroll, skip link, reduced motion và luồng luyện tập fixture. Ảnh nằm dưới test-results/, không commit vào source. Kết quả từng lần chạy ghi ở STATUS/CHANGELOG.
- tests/ui/fixtures.ts chỉ ẩn portal của Next Dev Tools trong browser test để badge không che tab bar; không force click, vẫn kiểm pointer hit-testing và fail khi có pageerror. Ảnh dùng CSS pixels; cấu hình Dev Tools của app giữ nguyên.
- Tại bước 1, các bước 2–6 còn chờ; tiến độ hiện tại theo TASKS. Chưa đổi SQL, logic chấm, Auth hay dữ liệu cloud.

## Điều chỉnh desktop-first — 21/11/2026

Sidebar dùng chung DOM điều hướng, chuyển bố cục bằng CSS tại 768px; không tạo bản nav trùng. Skill quy định panel phải cho lời giải/xác nhận trên desktop và bottom sheet trên mobile; phần panel chưa triển khai ở lượt này. Test thêm 767/768/1440px; ảnh chụp giữ caret ban đầu để tránh thay inline style khi hydration.

## Trang chủ A2 — 21/11/2026

`page.tsx` dùng danh sách nhóm theo token chung, skeleton trong Suspense hiện có và trạng thái lỗi/rỗng có ngữ nghĩa; giữ `connection()`/RPC và retry GET. StartForm giữ Server Action/useActionState, bổ sung aria-busy và nút đầy chiều ngang trên mobile; từ 1024px nút nằm bên phải hàng. Không thêm dependency hoặc đổi luồng dữ liệu/auth. Bằng chứng local và giới hạn ở STATUS/CHANGELOG.

## Làm bài A3 — 21/11/2026

Quiz giữ radio có kiểm soát trong state và tính tiến độ từ số câu đã chọn. Submit đầu mở native `dialog.showModal()`; xác nhận mới gọi Server Action hiện có. Dialog là panel phải từ 768px/bottom sheet mobile, giữ cùng DOM khi resize, có vòng Tab/Shift+Tab, Escape/quay lại trả focus, nền inert và khóa scroll; pending khóa lựa chọn/nút/đóng modal. Chặn native reset của form để action trả lỗi không xóa radio trước retry; lưu nháp sau reload từ B5. CSS tôn trọng safe area/reduced motion. Fixture local thêm chế độ lỗi submit để kiểm phục hồi; không đổi SQL/auth/chấm bài. Tại thời điểm A3, trang kết quả/lời giải còn chờ A4.

## Kết quả A4 — 21/11/2026

- Server page chỉ render Client Component `Results` khi RPC trả trạng thái `submitted`; nhánh làm bài vẫn dùng Quiz, không truyền key/lời giải trước nộp. Điểm tổng kết lấy nguyên `correct_count/total_count`; so sánh đáp án chỉ để hiển thị trạng thái từng câu sau nộp.
- Results giữ câu đang xem trong state, mở native dialog; CSS dùng chung hình dạng/chuyển động với xác nhận A3. Panel phải từ 768px/bottom sheet mobile giữ nội dung khi resize; header/nút đóng sticky, phần lời giải cuộn, nền inert/khóa scroll, Tab/Shift+Tab và Escape/đóng trả focus đúng nút mở.
- Điểm có count-up 450ms; accessible name luôn là điểm cuối, reduced motion hiển thị ngay và dừng animation nếu tùy chọn đổi. Trang attempts có skeleton Suspense và retry GET cho lỗi đọc; fixture bổ sung lỗi/chậm get_attempt. Không đổi SQL, action, auth hoặc dependency; bằng chứng và giới hạn ở STATUS/CHANGELOG.

## Học hằng ngày C — 16/12/2026

- Route mới: `/today`, `/study`, `/study/[level]`, `/lessons/[id]`, `/review`, `/mistakes`, `/search`; trang riêng tư dùng `requireUser`, trang đọc dùng `studyClient()` (phiên tuỳ chọn). Mọi dữ liệu runtime nằm trong Suspense, gọi `connection()` trước RPC (Cache Components). `src/proxy.ts` mở rộng matcher để làm mới cookie.
- Client component chỉ cho phiên tương tác (`review/session.tsx`, `mistakes/session.tsx`, form ghi); ghi qua server action → RPC, không gửi đáp án sổ lỗi sai xuống trước khi chọn.
- Mock `scripts/mock-supabase.mjs` thêm RPC học, `/test/study-reset` và mode `study-error`.

## Kanji, ngữ pháp, ghi chú, tiến độ D — 17/12/2026

- Route mới: `/kanji/[character]` (chi tiết + `StrokeViewer` client: từng nét từ KanjiVG, phát tự động tắt khi reduced-motion), `/progress` (cấp độ × loại mục, độ chính xác luyện đề theo `skill`). `/search` gọi song song `search_vocab` + `search_kanji`.
- Furigana toàn app: thuộc tính `data-furigana` trên `<html>` do script inline đặt trước khi vẽ (từ localStorage `nl-furigana`) + nút `FuriganaToggle` (`useSyncExternalStore`); CSS ẩn `rt/rp/.furigana-line`. Chỉ lưu ở trình duyệt, chưa đồng bộ theo tài khoản. Cách đọc ở thẻ ôn là đáp án nên luôn hiện.
- Ghi chú: `NoteForm` (client) → server action `saveNote` → RPC `save_item_note`; trang đọc nằm trong Suspense và nhận `note` từ `get_lesson/get_kanji/due_cards`.
- Content: `scripts/content/import-kanji.mjs` sinh `content/lessons/nX-kanji.json` + `content/kanji/strokes.json`; validator kiểm Kanji/ví dụ ngữ pháp/độ phủ nét; `seed:generate` sinh thêm `0004_kanji_strokes.sql`.

## AI Gemini E — 25/12/2026
- `src/lib/ai/core.ts` (chỉ server, tự đủ để test Node đọc): provider Gemini qua `fetch` REST (khóa ở header `x-goog-api-key`, JSON schema, timeout 25 giây; 429 → `AiRateLimited`), provider mock (`AI_PROVIDER=mock`, bị chặn khi `NODE_ENV=production`), `runAiTask` (giữ chỗ hạn mức → cache → gọi → kiểm đầu ra bằng parser chặt → ghi usage), prompt coi nội dung là dữ liệu trong khối phân cách.
- Server Actions: `attempts/ai-actions.ts` (E3 giải thích sau nộp; lấy câu + đáp án từ `get_attempt`, chưa nộp thì từ chối trước khi chạm hạn mức), `ai/actions.ts` (E6 sửa câu viết, E4 tạo 3 câu lưu nháp, danh sách/xóa nháp). UI: nút "Hỏi AI" trong hộp thoại lời giải, `AiAssistant` (panel phải/bottom sheet) trong layout.
- Env: `GEMINI_API_KEY` (bắt buộc), `GEMINI_MODEL` (mặc định `gemini-3.5-flash-lite`); không có tiền tố NEXT_PUBLIC_. Hộp thoại lời giải giờ xoay vòng focus giữa các nút thay vì khóa ở nút Đóng.

## OCR, bộ đề riêng, cộng đồng, PWA — 25/12/2026
- `POST /api/ocr` (`src/app/api/ocr/route.ts`): đăng nhập + kiểm Origin + giới hạn 4 MB, nhận diện JPEG/PNG/WebP bằng chữ ký byte, Gemini vision (`ocrToDraft` trong `core.ts`) → `save_ai_draft(source=ocr)`. Ảnh chỉ nằm trong bộ nhớ request; không có Storage. `/drafts/[id]` sửa, `create_private_set` tạo bộ riêng; `/my-sets`, `/sets/[id]` (link/cộng đồng, báo cáo), `/community`, `/moderation`.
- Hộp thoại Next 16 với cacheComponents giữ route cũ ở trạng thái ẩn (Activity) nên test dùng role/phạm vi thay vì getByText toàn trang. `usePathname` trong layout phải nằm trong Suspense (đã tách `CloseOnNavigate`).
- PWA: `app/manifest.ts`, `public/sw.js` (chỉ cache `/_next/static`, `/icons`, trang `/offline.html`), `RegisterServiceWorker` chỉ ở production. Quy trình phát hành/quay lui: `docs/RELEASE.md`; công cụ vận hành: `scripts/ops/verify-rls.mjs`, `playwright.preview.config.ts`.
