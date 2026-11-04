# Ghi chú học tập

## 02/11/2026 — Danh sách dữ liệu thật

- `git status --short --branch`, `git log -5 --oneline`: xem nhánh và thay đổi trước khi sửa. `git ls-remote origin refs/heads/main` kiểm tra HEAD thật trên GitHub, không chỉ tin origin/main lưu ở máy.
- HTTP 200 từ API chứng minh truy vấn runtime chạy được. Build xanh chỉ chứng minh biên dịch/render theo điều kiện build; không thay kiểm thử quyền DB.
- GRANT giống quyền vào bảng; RLS giống điều kiện WHERE bắt buộc theo vai trò. `.eq('status','published')` là lọc thêm ở app, không thay lớp bảo vệ DB.
- Hàm đọc dùng chung tránh page phải gọi HTTP vòng qua API của chính mình. Server Component gửi HTML tới trình duyệt, truy vấn Supabase chạy trên server.
- Với Cache Components, Suspense cho phép gửi khung trang và chữ đang tải trước. `await connection()` giữ truy vấn ở thời điểm có request thật; không lấy dữ liệu DB cố định lúc build.
- SQL position BETWEEN 1 AND 4 + UNIQUE chỉ cấm trùng và giới hạn tối đa bốn option. Muốn xuất bản câu có đủ bốn option cần kiểm tra riêng, không thể suy ra từ CHECK này.
- Sandbox ban đầu chặn DNS và ghi `.git`; phải xin quyền lệnh tương ứng. Không sửa URL hay tắt TLS để chữa lỗi quyền môi trường.
- `npm run lint` kiểm quy tắc code; `npm run build` kiểm TypeScript và production build. Cần thêm kiểm thử runtime, trạng thái lỗi/rỗng và giao diện trình duyệt.
- Retry dùng form GET với button để thực hiện request mới tới `/`; không dùng Link chuyển tới chính URL đang lỗi vì mục tiêu là tải lại dữ liệu.
- Lint cuối phiên và TypeScript qua. Build chưa qua: Turbopack CSS loader báo bind port EPERM kể cả lần thử có yêu cầu quyền ngoài sandbox. Đây là blocker môi trường quan sát được, chưa đủ bằng chứng để kết luận không còn lỗi build khác.

## 02/11/2026 — Auth, snapshot và kiểm thử

- Cache `.next` cũ giữ lỗi bind port. Kiểm tra socket local bind thành công rồi di chuyển cache sang `/tmp/nihongo-next-before-mvp-1793619400`; build qua mà không sửa config. Không cần xóa source hay hạ Next.
- `SECURITY DEFINER` chạy với quyền chủ hàm, nên phải kiểm auth.uid/owner trong hàm, search_path rỗng và REVOKE hàm nội bộ. Nó không có nghĩa là mở quyền đáp án cho client.
- GRANT SELECT theo cột cho attempts cho phép đọc metadata lịch sử, nhưng không đọc snapshot có đáp án. RLS vẫn lọc owner như WHERE bắt buộc.
- Snapshot tương tự bản sao hóa đơn tại thời điểm mua: sửa danh mục sản phẩm sau này không làm thay đổi hóa đơn cũ. Ở đây giữ prompt/options/key/explanation của lượt làm.
- FOR UPDATE xếp hàng các lần nộp cùng lượt. Lần đầu tính điểm; lần sau thấy submitted và trả kết quả đã lưu. Advisory lock + unique partial ngăn tạo hai lượt đang làm cùng user/bộ.
- PGlite chạy PostgreSQL trong bộ nhớ để apply SQL thật và thử hai vai trò/user. Nó không kiểm chứng mạng, email, PostgREST hoặc cạnh tranh nhiều kết nối cloud.
- Playwright chạy browser desktop/mobile; fixture Auth chỉ dùng local. Test lần đầu bắt lỗi thời gian trong prerender auth: thêm connection trước requireUser, không bỏ Cache Components.
- 30 câu tự biên soạn đã kiểm cấu trúc 4 lựa chọn/key/explanation và rà câu gây nhập nhằng. Không phải đề chính thức; vẫn cần người có chuyên môn rà độ khó N3 trước phát hành rộng.

## 04/11/2026 — Format an toàn và đọc bằng chứng

- Khoảng trắng trong chuỗi SQL là dữ liệu. So sánh bằng cách bỏ mọi whitespace có thể bỏ sót lỗi, ví dụ đổi một câu Nhật hoặc nội dung giải thích. Scanner tách quoted/comment/body ra và so nguyên văn, chỉ thay khoảng trắng ở bên ngoài.
- Dollar-quoted function body là một literal đối với SQL bên ngoài. Theo yêu cầu phiên này, không format phần thân dù trình bày còn dày; giữ nguyên 7 body.
- Hash byte thay đổi sau format không đồng nghĩa logic đổi. Ngược lại, migration runner dùng checksum có thể vẫn từ chối file đã sửa; phải kiểm ledger thực tế. Repo hiện chỉ thấy apply DataGrip thủ công và PGlite test.
- `git status`, `git log`, `git show`: working tree và commit khác nhau. Một tính năng trong file chưa chứng minh đã commit/deploy. `git ls-files --cached --ignored --exclude-standard` tìm file đã tracked nhưng khớp ignore; lượt này không có kết quả.
- `.gitignore` không xóa file local, không bỏ theo dõi file đã tracked và không xóa lịch sử. Không ignore cả thư mục docs/agent chỉ vì có output phụ bên trong.
- Public SVG không được import vẫn có thể truy cập qua URL; favicon/page/layout/proxy còn được framework dùng bằng quy ước tên. Không xóa chỉ dựa trên import search.
- `npm test` trong sandbox lần này chỉ hiện một file pass; chạy ngoài sandbox mới thấy 10 ca. Chỉ ghi 10/10 khi có output xác nhận, không suy từ số test khai báo trong source.
- Graphify chỉ hữu ích khi truy cập đúng bản cài và scope an toàn. Không tìm thấy trong PATH/skill đã kiểm không chứng minh chưa cài ở IDE hoặc môi trường khác; có thể tiếp tục bằng source.
