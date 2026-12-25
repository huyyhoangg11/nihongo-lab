# Rà soát repository — 04/11/2026

## Phạm vi và baseline

HEAD `d7ac2a0`, nhánh `feat/practice-ui`. Git có 5 commit, nhiều thay đổi code/docs/dependency và file untracked tồn tại trước lượt này. Đã lưu bản trước sửa của 54 file không chứa env/cấu hình riêng vào thư mục tạm `/tmp/nihongo-review-20261104/before` và manifest SHA-256 để tách diff lượt này khỏi diff với HEAD. Thư mục tạm không phải artifact versioned, có thể mất sau reboot.

Không sửa src, package/lock, scripts ứng dụng, test, next.config, content JSON hoặc cấu hình deploy. Không commit/push/merge/deploy/apply SQL cloud. Xem PROJECT_HISTORY cho lịch sử từ đầu.

## Graphify

Không có tool Graphify trong catalog tools, không có executable `graphify` trong PATH hoặc module Python graphify. Đã tìm filename Graphify/skill trong repo và các vị trí `.codex`, `.claude`, `.agents`, `.local`, `.config` của user; các thư mục skill phổ biến không có Graphify truy cập được. Tìm bổ sung tên Graphify trong home tới độ sâu 5 cũng không có kết quả. Không tìm thấy hướng dẫn phiên bản đã cài để chạy an toàn. Điều này không chứng minh Graphify chưa cài ở một môi trường/IDE/venv khác.

Không đoán lệnh, không cài/nâng cấp, không tạo hoặc sử dụng graph cũ. Phương pháp thay thế: rg liệt kê source/import/reference; đọc helper/action/RPC/generator/tests; đối chiếu commit. Nếu cung cấp được đường dẫn executable/skill sau này, đọc hướng dẫn trước khi index.

Phạm vi dự kiến nếu dùng graph: chỉ allowlist `src`, `db`, `scripts`, `tests`, file config public cần thiết. Không index `.env*`, secrets, `.git`, `.codex` cấu hình cá nhân, node_modules, .next, test-results, logs, dumps, nội dung cá nhân. Chỉ xem content/docs sau khi rà dữ liệu; không mặc định gửi chúng ra dịch vụ ngoài. Chưa biết tên output Graphify của bản cài, nên không đoán ignore path hoặc ignore toàn bộ thư mục agent.

## Định dạng SQL và bằng chứng

Không có pg_format/sqlformat/sqlparse/pglast sẵn trong môi trường đã kiểm. Không cài dependency. Dùng scanner trạng thái nhỏ chỉ cho cú pháp gặp trong các file này: phân biệt whitespace, token/operator, single/double quote với doubled quote, comment dòng/block lồng nhau và dollar quote. Dollar body là một token bất biến. Scanner dừng nếu gặp escape string chưa hỗ trợ; không phải parser PostgreSQL tổng quát.

Thử candidate 0001 ở `/tmp` trước, xem diff rồi mới áp dụng; không dùng regex thay whitespace toàn file. Đã so sánh thứ tự `(loại token, nguyên văn token)` trước/sau, gồm case, literal/comment và toàn bộ body. PostgreSQL PGlite qua tests bổ sung kiểm cú pháp/thực thi. Không dùng xóa toàn bộ whitespace làm bằng chứng duy nhất.

| File | Token | Token protected (literal/identifier/comment/body) | Dollar body | Kết quả |
| --- | ---: | ---: | ---: | --- |
| migrations/0001_initial.sql | 990 | 56 | 0 | Chỉ indent/newline |
| migrations/0002_practice_sets_read_policy.sql | 49 | 4 | 0 | Chỉ thêm newline cuối file |
| migrations/0003_auth_practice.sql | 501 | 23 | 7 | Format phần ngoài body; body giữ byte |
| seeds/0001_practice_sets_demo.sql | 52 | 10 | 0 | Cột tách dòng; dữ liệu giữ nguyên |
| seeds/0002_n3_starter.sql | 6893 | 706 | 0 | File sinh tự động, giữ nguyên byte |

Tất cả so sánh token đều bằng nhau. Không đổi thứ tự statement, tên, biểu thức, quyền, RLS hoặc seed. Thân hàm vẫn còn chỗ trình bày dày vì yêu cầu giữ nguyên dollar-quoted body. Không chạy generator để format seed sinh tự động.

Không thấy migration runner, ledger hay checksum config trong package/scripts/repo. Thực tế đang là apply DataGrip thủ công theo bàn giao. Format thay đổi hash byte của migration đã apply; không thay DB đang tồn tại. Nếu có ledger bên ngoài repo, phải đối chiếu ledger trước sử dụng; lượt này chưa truy cập được ledger cloud. Không apply lại 0001/0002 chỉ vì Git có diff.

## Git/file audit

| Nhóm | Quyết định và bằng chứng |
| --- | --- |
| package-lock.json, .nvmrc, .env.example | Giữ: npm lock và Node 24; mẫu env chỉ hai tên với giá trị trống |
| src, db, content, tests, scripts, docs | Giữ: app/framework, SQL và fixture/test/generator có reference thực tế |
| layout/page/route/error/proxy/favicon | Giữ: Next dùng quy ước tên, không cần import trực tiếp |
| public/file.svg, globe.svg, next.svg, vercel.svg, window.svg | Không thấy reference trong src/docs/README; vẫn là URL static public và tài sản tracked, giữ để chủ dự án quyết định |
| .codex/config.toml | Untracked có sẵn, cấu hình MCP idea; giữ nguyên để chủ dự án quyết định chia sẻ, không in giá trị URL, không ignore toàn .codex |
| AGENTS.md | Giữ các block Next tự quản lý; bổ sung liên kết lịch sử và quy tắc bảo trì |
| .env.local, node_modules, .next, .idea, test-results | Đã có ignore phù hợp; không đọc env thực; không xóa |
| Cache/log/editor recovery | Thêm `*.log`, `/.cache/`, `/logs/`, `/tmp/`, `*.swp`, `*.swo`, `*~` |
| Graph output | Chưa thấy output đã xác định, không thêm pattern suy đoán |

Không xóa hoặc bỏ theo dõi file nào. `git ls-files --cached --ignored --exclude-standard` không trả file. Không ignore `.agents`, `.codex`, `.github`, docs một cách đại trà. Gitignore chỉ ngăn add mới, không xóa dữ liệu đã có trong index/lịch sử.

Secret audit giới hạn: kiểm tên tracked/reachable history không có .env.local/.env hoặc IDE config; scan 26 blob khác nhau của 5 commit với pattern private key, GitHub token, Supabase secret/JWT không có hit. Không in giá trị; `.env.example` hai giá trị rỗng. Scan pattern không chứng minh mọi secret đều vắng mặt; không kiểm object unreachable, remote history khác hay env thật.

## Phát hiện riêng, không sửa logic

- `get_attempt` dùng jsonb_agg từ jsonb_array_elements không có ORDER BY/ordinality. Thường quan sát theo thứ tự array, nhưng chưa có bảo đảm thứ tự aggregate rõ trong SQL; nên review thêm khi sửa nghiệp vụ, nhất là thứ tự lời giải. Không đổi trong lượt format.
- `start_attempt` tái sử dụng in_progress trước khi kiểm content_snapshot; lượt legacy không snapshot có thể dẫn tới get_attempt báo LEGACY_ATTEMPT. SETUP đã preflight lượt trùng, chưa có quy trình nâng cấp lượt legacy. Ghi nhận khả năng từ source, chưa tái hiện với dữ liệu cloud.
- Snapshot/RPC definer được test trên PGlite với owner giả lập; vẫn cần test grants, auth.uid và concurrent locks trên Supabase thật. Profile backfill/partial unique index cần preflight trước apply.
- Demo Auth giả lập không xác minh JWT thật, không thể dùng làm chứng nhận an toàn cloud. History chỉ 50 lượt, không lưu lựa chọn nháp; đây là giới hạn hiện có.
- Nội dung tự biên soạn cần review chuyên môn; test có bốn options/key không chứng minh câu đạt chuẩn N3 hoặc chỉ một đáp án hợp lý.

**Cập nhật 14/12/2026:** hai phát hiện đầu (thứ tự `get_attempt`, lượt legacy trong `start_attempt`) đã được sửa trong migration 0005 và có test PGlite; chưa apply cloud. Lưu nháp và phân trang (giới hạn thứ tư) đã có ở B5/B7.

## Kiểm tra lượt này

`npm run lint` exit 0. `npm test` trong sandbox chỉ báo một file pass, không đủ để nói 10 ca đã chạy; chạy lại ngoài sandbox hiển thị 10/10 qua. Các SQL được apply vào DB PGlite tạm trong test, không phải cloud. Không chạy build/browser lại vì không sửa app/config Next/dependency; kết quả lịch sử 02/11 vẫn tách riêng.

Diff và bảo toàn source, liên kết Markdown, tên scripts README, ignore rules và token/hash SQL được kiểm ở bước chốt. Báo cáo này không chứng minh Preview/Production hiện tại; không gọi endpoint cloud lượt này.

## Hash byte SQL trước/sau

Các hash SHA-256 này thuộc working tree đầu/cuối lượt review, không mặc định là hash migration đã apply trên cloud.

- `db/migrations/0001_initial.sql`
  - Trước: `4626743e24af251738cc55f27185016928a6f17b09fd49948fcf75f3cf9279fb`
  - Sau: `bf81108a8511bba81c60bde4847f93ea502f7cb650af6dba7290cf4522d18495`

- `db/migrations/0002_practice_sets_read_policy.sql`
  - Trước: `bd5b51b7464f59c0dc6d79cf6610ee9e55fcc723d54d183d06c8c73aabb953b5`
  - Sau: `4f8d4e1601706e21a5368c9196c1c60180bc40c06f844aa83cd5a2604e6a74fe`

- `db/migrations/0003_auth_practice.sql`
  - Trước: `db3a5d4f866b5da524cf58bc59dd112eee7afbf61286f789012ab3f647dc4035`
  - Sau: `66499344d2ddf91a1591212fa32c5460a9d3961230cadd4c10e6366ed964f2db`

- `db/seeds/0001_practice_sets_demo.sql`
  - Trước: `8bf7f555819b6c0c5cdb52714b571fe54685fe5bfbd6fabec66c2bfaa4275582`
  - Sau: `2ae296acdbaaa5f0c8455940b587929babfe1094ffa171aed5b97cc3195a5424`

- `db/seeds/0002_n3_starter.sql`
  - Trước: `20f96ab5b2e645719c3e1bfc18166c6f2e83266ad60a3cfacb8f249ddd448e3a`
  - Sau: `20f96ab5b2e645719c3e1bfc18166c6f2e83266ad60a3cfacb8f249ddd448e3a`

Chốt review: 21 liên kết Markdown local trong README/docs tồn tại; mọi npm run được nêu ở README có trong package.json. Manifest xác nhận không đổi src/tests/scripts/content/public/package/lock/next.config/playwright.config so với đầu lượt. Pattern scan working tree nguồn đã có trong manifest không có hit; không đọc env thật. Git diff --check qua.
