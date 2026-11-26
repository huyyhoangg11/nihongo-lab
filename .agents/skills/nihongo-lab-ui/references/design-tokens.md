# Design tokens — Nihongo Lab

Chỉ đọc khi cần chọn/triển khai token cho UI. Các bảng dưới là thiết kế mục tiêu; palette, font và khung điều hướng đã có trong globals.css.

## Màu

| CSS variable | Giá trị | Vai trò |
| --- | --- | --- |
| `--bg` | `#FFFAF9` | Nền trang trắng ấm |
| `--surface` | `#FFFFFF` | Card, sheet |
| `--surface-2` | `#FDF1F0` | Bề mặt phụ |
| `--primary` | `#C8434B` | Nút chính, chọn, điểm nhấn nhỏ |
| `--primary-pressed` | `#B03A41` | Nút chính đang nhấn |
| `--primary-tint` | `#FBE4E3` | Nền đáp án được chọn |
| `--text` | `#2A2224` | Chữ chính |
| `--text-muted` | `#7B6C6E` | Chữ phụ |
| `--border` | `#F0E2E1` | Viền, vạch ngăn trang trí |
| `--correct` | `#2F9E6B` | Đúng, kèm icon hoặc chữ |
| `--incorrect` | `#D9822B` | Sai, kèm icon X |

Đỏ thương hiệu không biểu thị Sai. Kiểm tương phản WCAG AA của từng cặp chữ/nền thực tế; màu trạng thái không mặc định đạt AA khi dùng làm chữ trên nền sáng. Khi cần, dùng chữ `--text` và giữ màu trạng thái ở điểm nhấn. Viền trang trí không thay thế dấu hiệu nhận biết control/focus.

Dark mode làm sau, chỉ khi được yêu cầu: dùng `prefers-color-scheme`, nền `#1C1718`, đỏ giảm bão hòa; chưa chốt giá trị đỏ tối hoặc khẳng định tương phản palette tối.

## Typography

| Token / thuộc tính | Giá trị |
| --- | --- |
| `--font-ui` | `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif` |
| `--font-japanese` | `"Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif` |
| `--text-large-title` | `34px` |
| `--text-title` | `28px` |
| `--text-heading` | `22px` |
| `--text-body` | `17px` |
| `--text-detail` | `15px` |
| `--text-caption` | `13px` |
| Cỡ chữ Nhật | Lớn hơn chữ tương ứng `1–2px` |
| Line-height chữ Nhật | `≥ 1.7` |

Dùng font sẵn trên hệ thống; không tải font ngoài chỉ vì tên nằm trong stack. Kiểm dấu tiếng Việt, glyph Nhật và furigana `<ruby>`/`<rt>`.

## Hình dạng, bóng và vùng chạm

| Token / thuộc tính | Giá trị |
| --- | --- |
| `--radius-card` | `20px` |
| `--radius-control` | `14px` |
| `--shadow-card` | `0 1px 2px rgb(42 34 36 / 0.04), 0 8px 24px rgb(42 34 36 / 0.06)` |
| Alpha bóng tối đa | `0.06` |
| `--nav-background` | `rgb(255 255 255 / 0.72)` |
| `--nav-backdrop` | `blur(20px) saturate(180%)` |
| `--sidebar-width` | `240px`, chỉ dùng từ 768px; nội dung chừa chiều rộng này cộng safe area trái |
| Panel lời giải (khi triển khai) | Bên phải từ 768px, rộng tối đa `400px`, không vượt phần viewport còn lại sau sidebar; dưới 768px dùng bottom sheet |
| `--touch-target` | `44px` tối thiểu ở cả chiều rộng và chiều cao |

Tab bar phải tính `env(safe-area-inset-bottom)` và khoảng trống nội dung tương ứng; xem cả inset trên/trái/phải.

## Chuyển động

| Token / thuộc tính | Giá trị |
| --- | --- |
| `--press-scale` | `0.97` |
| `--duration-press` | `120ms` |
| `--duration-transition` | `300ms` mặc định; cho phép `250–400ms` |
| `--ease-ui` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| Thả nút | Nảy nhẹ bằng CSS, không cần thư viện |
| Skeleton / điểm số | Shimmer nhẹ / count-up ngắn |
| Reduced motion | Chỉ fade; tắt shimmer, scale/nảy và count-up |

Kiểm cả CSS lẫn JavaScript khi xử lý `prefers-reduced-motion`; không chỉ giảm thời lượng một hiệu ứng vẫn còn chuyển động.

## Tích hợp Tailwind v4 hiện có

- Đặt biến màu/font nền tảng ở `:root` trong `src/app/globals.css`; map qua `@theme inline`, ví dụ `--color-bg: var(--bg)`, `--color-primary: var(--primary)`, `--font-sans: var(--font-ui)`, `--font-ja: var(--font-japanese)`. Dùng cùng quy ước cho các màu còn lại.
- Đặt token `--text-*`, `--radius-*`, `--shadow-*`, `--ease-ui` trong `@theme` để có utilities tương ứng. Biến thời lượng, scale, touch target và backdrop có thể ở `:root`, dùng CSS hoặc arbitrary values. Không tạo tailwind.config.
- Giữ `@import "tailwindcss"` và hợp nhất block theme đang có. Kiểm alias `--background`/`--foreground` và `--color-background`/`--color-foreground` khi chuyển nền/chữ để tránh sót theme cũ.
- `src/app/layout.tsx` đã dùng font hệ thống và Navigation trong Suspense. Không thêm lại tải font ngoài.
- `.field`, `.button`, `:focus-visible` trong globals.css và sidebar/tab bar ở `src/components/navigation.tsx` là điểm tích hợp hiện có; giữ trạng thái disabled/pending/error của `start-form.tsx` khi đổi style.
