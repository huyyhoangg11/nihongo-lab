---
name: nihongo-lab-ui
description: Dùng khi tạo hoặc sửa giao diện, màu sắc, component, animation hoặc responsive của Nihongo Lab (đỏ–trắng, desktop-first kiểu macOS, mobile kiểu iOS).
---

# Nihongo Lab UI

Tuân thủ [AGENTS.md](../../../AGENTS.md) cho quy trình đọc tài liệu, bảo toàn thay đổi, báo cáo và cập nhật tài liệu; không sao chép các quy tắc chung vào skill này.
Giao diện tiếng Việt, ưu tiên desktop (desktop-first) cho luồng N3: bộ bài → đăng nhập → làm bài → nộp → điểm/lời giải → lịch sử. Chỉ áp dụng thiết kế vào phần được yêu cầu.

## Ràng buộc kỹ thuật và điểm tích hợp

- Next.js 16 App Router, React 19, Tailwind v4. Token đặt bằng CSS variables và `@theme`/`@theme inline` trong `src/app/globals.css`; không tạo tailwind.config.
- Với Cache Components/partialPrefetching, Suspense cho dữ liệu runtime và việc đọc docs trong `node_modules/next/dist/docs` trước dùng API Next mới, làm theo AGENTS.md; dùng skeleton làm fallback UI.
- Không thêm dependency, kể cả thư viện animation, nếu chưa hỏi người dùng. Mặc định dùng CSS transitions/keyframes và Tailwind.
- Không đổi logic chấm điểm, database hoặc auth; không gửi đáp án/giải thích xuống client trước khi nộp.
- Không đụng các khối BEGIN/END do `next dev` tự sinh trong AGENTS.md.
- Đọc `src/app/globals.css`, `src/app/layout.tsx`, `src/components/`, `next.config.ts` và component/trang liên quan trước sửa. CSS đã có token đỏ–trắng, `.field`, `.button`, focus đỏ và alias background/foreground; layout dùng font hệ thống.
- `src/components/navigation.tsx` chứa điều hướng trong root layout; `shell.tsx` chứa nội dung và tiêu đề; `start-form.tsx` dùng `useActionState`. Giữ hành vi pending/disabled/error và liên kết hiện có khi đổi hình thức.
- Khi chuyển sang font hệ thống trong phạm vi được yêu cầu, đối chiếu cả CSS và layout để bỏ phụ thuộc font cũ phù hợp; giữ `lang="vi"` và metadata.

## Design spec

Đỏ – trắng dịu mắt; desktop kiểu macOS, mobile kiểu iOS: sạch, bo tròn, thoáng. Không dùng asset, icon hay logo của Apple; dùng font hệ thống.
Đọc [references/design-tokens.md](references/design-tokens.md) khi cần chọn hoặc triển khai màu, font/cỡ chữ, bo góc, bóng, độ mờ hay chuyển động. Bảng giá trị nằm trong reference; đối chiếu globals.css để xác định token đã triển khai.

### Màu và chữ

- Diện tích lớn dùng trắng/trắng ấm; đỏ thương hiệu chỉ dành cho nút chính, trạng thái được chọn và điểm nhấn nhỏ.
- Đúng dùng xanh; Sai dùng cam kèm icon X, không dùng đỏ thương hiệu cho Sai. Không chỉ dựa vào màu: luôn kèm icon hoặc chữ.
- Chữ phải đạt tương phản WCAG AA trên nền thực tế, kể cả trạng thái chọn và thanh điều hướng trong mờ.
- Dùng stack hệ thống Latin/Việt và Nhật trong reference; kiểm đủ dấu tiếng Việt. Chữ Nhật lớn hơn chữ tương ứng, line-height thoáng, gắn `lang="ja"` và dùng `<ruby>`/`<rt>` cho furigana.
- Dark mode làm sau khi được yêu cầu, qua `prefers-color-scheme`; nền tối và đỏ giảm bão hòa theo định hướng trong reference.

### Hình dạng và bố cục

- Card, nút và ô chọn bo tròn theo token; bóng rất nhẹ.
- Tiêu đề “large title” thu nhỏ khi cuộn; thanh điều hướng có nền trong mờ và backdrop blur/saturate theo token.
- Từ **768px**: sidebar cố định bên trái kiểu macOS, nav xếp dọc, nền mờ dịu và hàng được chọn rõ ràng; nội dung chừa chiều rộng sidebar, không có tab bar dưới.
- Dưới **768px**: tab bar dưới: Bộ bài / Lịch sử / Tài khoản; tôn trọng `env(safe-area-inset-*)` và chừa khoảng trống để tab bar không che nội dung.
- Danh sách “inset grouped list”: nhóm bo tròn, vạch ngăn mảnh, chevron bên phải.
- Đáp án là hàng bo tròn có radio; khi chọn dùng nền primary-tint và viền primary.
- Lọc Tất cả/Đang làm/Đã nộp bằng segmented control kiểu iOS khi tính năng lọc nằm trong yêu cầu.
- Giải thích đáp án và xác nhận nộp: từ **768px** dùng panel bên phải; dưới **768px** dùng bottom sheet. Cùng nội dung/trạng thái khi đổi kích thước; giữ nút đóng, Escape, quản lý/trả focus, không để panel che sidebar hoặc tràn viewport. Nếu modal, chặn tương tác nền và giữ focus bên trong. Triển khai ở bước trang tương ứng; không tự mở rộng phạm vi.
- Vùng chạm đạt kích thước tối thiểu trong reference; giữ focus nhìn thấy được, không tràn ngang trên mobile.

### Chuyển động

- Nhấn thu nhỏ, thả ra nảy nhẹ theo token; hover không được là tín hiệu duy nhất.
- Panel/sheet/chuyển trang/toggle dùng easing và thời lượng trong reference.
- Loading dùng skeleton shimmer nhẹ; điểm số có count-up ngắn sau khi server trả kết quả.
- BẮT BUỘC tôn trọng `prefers-reduced-motion`: chỉ fade, tắt shimmer và chuyển động scale/nảy; hiển thị ngay điểm cuối thay count-up.

## Kiểm tra và bàn giao sau thay đổi UI

1. Đối chiếu scripts trong `package.json`; chạy `npm run lint`, `npm run build`, `npm run test:ui` từ gốc repo. Dev dùng `npm run dev`; demo fixture dùng `npm run demo` khi cần.
2. Chụp và xem ảnh các trang đã sửa ở viewport desktop rộng **1280px** và mobile rộng **390px**; đặt kích thước rõ ràng, không mặc định preset Playwright trùng hai mốc này. Ghi đường dẫn ảnh và trạng thái đã chụp.
3. Kiểm cả ranh giới 767px/768px và desktop 1440px; kiểm loading/error/empty/pending, sidebar, tab bar/safe area, bàn phím/focus, chữ Việt/Nhật, tương phản và reduced motion ở phần bị tác động.
4. Ghi rõ lệnh/test đã chạy, kết quả và phần chưa chạy. Fixture local không chứng minh auth/cloud production hoạt động.
5. Sau mỗi lượt đổi UI, cập nhật `docs/STATUS.md` và append `docs/CHANGELOG.md` theo AGENTS.md.

Nếu yêu cầu chỉ tạo/sửa skill hoặc cấm chạy build, chỉ kiểm tra tài liệu skill và tuân thủ phạm vi đó; không tự chạy ứng dụng hay chụp ảnh UI chưa được sửa.
