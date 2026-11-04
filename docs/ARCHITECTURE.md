# Kiến trúc

Cập nhật 04/11/2026 (Asia/Bangkok); đối chiếu source, không đổi kiến trúc trong lượt review.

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
- UI đơn giản: `/login`, `/history`, `/attempts/[id]`, `/auth/confirm`. Quiz giữ lựa chọn trong state, không lưu nháp khi reload. History giới hạn 50 lượt. Start lặp dùng lại lượt đang làm.
- Danh sách dùng RPC list_practice_sets, ready kiểm đủ nội dung; demo không có câu không được bắt đầu. Cần migration 0003 trước chạy với cloud.

## Bản đồ thư mục

| Đường dẫn | Trách nhiệm |
| --- | --- |
| src/app/page.tsx | Danh sách N3, loading/error/empty |
| src/app/layout.tsx, globals.css | Ngôn ngữ, metadata, font, CSS |
| src/app/api/practice-sets/route.ts | API đọc metadata N3 |
| src/lib/practice-sets/read.ts | Truy vấn dùng chung cho page/API |
| src/lib/supabase/public.ts | Client anonymous, không lưu session |
| db/migrations | SQL cấu trúc/quyền, apply thủ công |
| db/seeds | Seed demo viết tay và seed N3 sinh từ JSON |
| docs | Trạng thái, kiến trúc, DB, học tập, nhật ký |

## Cấu hình và hosting

Chỉ hai tên env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Local `.env.local` (gitignore); mẫu `.env.example`; Vercel có cấu hình riêng cho Production/Preview. Không ghi giá trị vào tài liệu. Public key dùng cùng RLS, không phải service role.

Vercel nối GitHub, main là production theo bàn giao. Branch/Preview không tự tạo database riêng. Không có bằng chứng CI migration/backup/restore. Font Geist đang tải từ Google khi build, nên build cần mạng.

Tham khảo: [Next Cache Components](https://nextjs.org/docs/app/getting-started/caching), tài liệu connection đi kèm Next 16.4.3 tại `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md`.

## Bản đồ bổ sung

- `src/lib/supabase/server.ts`, `src/proxy.ts`: cookie session; `src/lib/practice/user.ts`: xác minh user.
- `src/app/login`, `src/app/auth/confirm`: đăng nhập/đăng ký/đăng xuất/xác nhận email.
- `src/app/attempts`, `src/app/history`: thao tác làm bài và đọc lịch sử.
- `src/components`: Shell điều hướng, form bắt đầu; `src/app/globals.css`: class field/button để dễ thay UI.
- `content/n3-starter.json` → `scripts/generate-seed.mjs` → seed SQL; không import JSON đáp án vào app/browser.
- `tests/database.test.mjs`: PostgreSQL PGlite 0.5.14 kiểm quyền/transaction/logic. `tests/ui`: Playwright 1.64.1 kiểm desktop/mobile với fixture; Auth giả lập, không thay test JWT/email thực tế.
- `npm run demo`: fixture PGlite tạm + Next dev cổng 3100, không cloud. Chi tiết ở SETUP.md.

Tham khảo Auth: [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs). Phiên bản Next/React không nâng. Chưa deploy thay đổi.

## Nguồn đối chiếu và giới hạn review 04/11

Không có Graphify truy cập được trong PATH/tools/skill đã tìm. Sơ đồ là bản đồ thủ công từ source: page/API → read helper → public client → list RPC; actions → requireUser → session client → start/submit RPC; history → SELECT owner RLS. Generator chỉ ghi seed ra file; demo/test tự dựng PGlite tạm. Không có bước apply Supabase tự động trong scripts.

Repo không có vercel.json hoặc workflow .github được tìm thấy. Điều này không phủ nhận cấu hình dashboard Vercel ngoài repo. Phiên bản PostgreSQL cloud, env/deploy dashboard và trạng thái server demo hiện tại chưa xác minh lượt này. Lịch sử và giới hạn bằng chứng ở PROJECT_HISTORY/REPOSITORY_REVIEW.
