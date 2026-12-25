# TASKS: Lộ trình Nihongo Lab đến bản V1 (Vercel + Supabase)

Mục tiêu V1: web laptop (có responsive), N5–N1, học hằng ngày, từ vựng/Kanji/ngữ pháp,
AI Gemini, OCR → đề riêng tư, deploy production ổn định trên Vercel + Supabase.
Ngoài V1: đóng góp đề công khai, app điện thoại/PWA (xem phiên H).

**Phiên hiện tại:** G (vận hành)  ← A–F và H xong ở mức code + local test; G2–G5, G7, G9 chờ khóa Supabase/Vercel (xem docs/RELEASE.md)

File này là nguồn sự thật cho tiến độ/checklist; STATUS chỉ tóm tắt và trỏ tới mục tiếp theo.

## Quy tắc làm việc (tiết kiệm token)

1. Mỗi phiên = một chat mới. Chỉ làm đúng mục của phiên hiện tại, mỗi lượt 1–2 mục.
2. Đọc tối thiểu: mục phiên hiện tại trong file này + `docs/STATUS.md`. Chỉ đọc ARCHITECTURE/DATABASE
   khi chạm vùng đó; CHANGELOG chỉ đọc mục mới nhất.
3. Dùng `rg` và đọc theo khoảng dòng. Không đọc lại cả file lớn, không in lại file vừa sửa.
4. Kiểm thử theo bậc: trong lúc làm chạy `npm run lint` + test liên quan; cuối mỗi mục lớn
   và cuối phiên chạy đủ `lint`, `build`, `test`, `test:ui`. Cắt output dài (`| tail -n 40`).
5. Ảnh chụp: chỉ trang đã đổi, ở 1440px và 390px.
6. Báo cáo cuối mỗi mục tối đa 8 dòng: đã làm gì, test nào đã chạy, phần chưa kiểm.
7. Không refactor ngoài phạm vi, không thêm dependency khi chưa hỏi.
8. Chỉ tick `[x]` khi có bằng chứng (code + test/ảnh). Việc chưa chắc thì để `[ ]` và ghi chú.
9. STATUS ≤ 60 dòng; mỗi mục CHANGELOG ≤ 5 dòng.

Mức bằng chứng: code / local test / Preview / Production. Ghi rõ khi tick.

---

## Phiên A: Giao diện mới (đỏ–trắng, kiểu iOS, desktop-first)
Xong khi: mọi trang hiện có dùng giao diện mới, lint/build/test:ui đạt, có ảnh 1440px và 390px. **Trạng thái 14/12/2026: A1–A7 xong (local).**
- [x] A1 Design tokens, `globals.css`, layout (nav mờ; desktop: thanh bên, <768px: tab bar dưới) — **code + local test/ảnh, 21/11/2026**: lint/build đạt, UI 14/14; ảnh 1440/390 và 767/768px. Chưa kiểm Preview/Production.
- [x] A2 Trang chủ (danh sách bộ bài, skeleton, trạng thái lỗi/rỗng) — **code + local test/ảnh, 21/11/2026**: danh sách nhóm đỏ–trắng, skeleton/reduced motion, lỗi/rỗng/retry, pending/bàn phím; lint/build đạt, test 10/10, test:ui 18/18; ảnh trang chủ 1440/390px trong `test-results/`. Chưa kiểm Preview/Production.
- [x] A3 Trang làm bài (hàng đáp án, tiến độ, xác nhận nộp bài) — **code + local test/ảnh, 21/11/2026**: radio chọn mới, progress, modal panel phải ≥768px/bottom sheet mobile; Escape/focus, pending, lỗi/retry giữ đáp án, nộp trắng. Lint/build đạt, test 10/10, test:ui 24/24; ảnh 1440/390px tại `test-results/quiz-*/`. Chưa kiểm Preview/Production/iOS thật.
- [x] A4 Trang kết quả (panel/bottom sheet giải thích) — **code + local test/ảnh, 21/11/2026**: điểm từ server, Đúng/Sai/Bỏ trống kèm icon, lời giải trong panel phải ≥768px/bottom sheet mobile; focus/Escape, reduced motion, loading/lỗi/retry. Lint/build đạt, test 10/10, test:ui 30/30; ảnh 1440/390px tại `test-results/results-*/`. Chưa kiểm Preview/Production/iOS thật.
- [x] A5 Lịch sử — **code + local test/ảnh, 26/11/2026**: tổng quan lượt, grouped list, nhãn trạng thái, skeleton/lỗi có tải lại/empty state; test UI riêng. Next 16.4.6. Lint/build đạt, test 10/10, test:ui 32/32; ảnh đã xem ở 1440/390px tại `test-results/history-a5-{1440,390}.png`. Chưa kiểm Preview/Production/iOS thật.
- [x] A6 Đăng nhập/đăng ký — **code + local test/ảnh, 14/12/2026**: thẻ tài khoản, segmented Đăng nhập/Đăng ký, hiện/ẩn mật khẩu, giữ dữ liệu khi lỗi, panel tài khoản khi đã đăng nhập, thông báo xác nhận lỗi; `tests/ui/auth.spec.ts`; ảnh `test-results/auth-login-*/{login,signup}-a6.png` (1440/390px). Chưa kiểm email/JWT cloud.
- [x] A7 Rà soát reduced-motion, tương phản, phím tắt, tab-order — **code + local test, 14/12/2026**: tính tương phản các cặp token (chữ phụ #6E5F61 ≥4.98:1 trên mọi nền, nhãn "Đang làm" dùng primary-pressed 4.91:1), tiêu đề tài liệu theo trang, phím 1–4 chọn đáp án, thứ tự Tab form đăng nhập, reduced motion đã có test ở nav/loading/quiz/results/login. Chưa thử trình đọc màn hình/iOS thật.

Đối chiếu A1 ngày 21/11: `globals.css`, layout/Navigation và `tests/ui/layout.spec.ts`; bằng chứng lượt trước tại [PROJECT_HISTORY](PROJECT_HISTORY.md#ui-desktop-first-2026-11-21). A2–A4 có kiểm thử local trong các lượt riêng, ghi ở STATUS/CHANGELOG; không suy rộng sang A5–A7.

## Phiên B: Nền móng dữ liệu và hoàn thiện lõi
Xong khi: schema mới có RLS + test, import dữ liệu chạy được, lõi luyện tập không còn lỗ hổng đã biết. **Trạng thái 14/12/2026: B1–B8 xong ở mức code + local test; chưa apply 0004/0005 lên Supabase, chưa kiểm Preview.**
- [x] B1 `docs/ROADMAP.md`: mô hình Cấp độ → Bài → Mục học, kế hoạch chuyển đổi schema — **code + tài liệu, 14/12/2026: [ROADMAP](ROADMAP.md) gồm mô hình, quyền, kế hoạch chuyển đổi, quyết định B8**
- [x] B2 Migration mới: level, lesson, item (vocab/kanji/grammar/question), `source`, `license`, `status`, `owner_id` — **code + PGlite local, 14/12/2026: `0004_content_model.sql`; chưa apply cloud**
- [x] B3 RLS cho bảng mới + test database (PGlite) — **local test, 14/12/2026: `tests/content-model.test.mjs` (anon/chủ/user khác/không ghi); chưa kiểm PostgREST cloud**
- [x] B4 Pipeline `content/` → `seed:generate` có bước kiểm tra schema dữ liệu — **local test, 14/12/2026: `scripts/content/validate.mjs`, `npm run content:check`, `tests/content.test.mjs`; seed 0003 sinh từ `content/lessons/`**
- [x] B5 Lưu nháp đáp án khi tải lại trang — **code + PGlite/UI local, 14/12/2026: migration 0005 `save_attempt_draft`, tự lưu sau 400ms, trạng thái lưu/lỗi/thử lại, khôi phục sau reload; `tests/attempt-drafts.test.mjs`, `tests/ui/core.spec.ts`**
- [x] B6 Quên mật khẩu, gửi lại email xác nhận — **code + UI fixture, 14/12/2026: `/login/recover` (quên mật khẩu + gửi lại xác nhận, phản hồi trung tính, 429), `/login/reset`, `/auth/confirm` nhận recovery. Cần cấu hình template Supabase (SETUP); chưa kiểm email thật**
- [x] B7 Phân trang lịch sử — **code + UI fixture, 14/12/2026: 20 lượt/trang, tổng/đã nộp bằng count, trang vượt phạm vi, điều hướng trước/sau; chưa kiểm PostgREST thật**
- [x] B8 Làm thử không đăng nhập (quyết định cách: Supabase anonymous sign-in hay lưu cục bộ) — **code + UI fixture, 14/12/2026: quyết định Supabase anonymous sign-in (ROADMAP); nút làm thử, nâng cấp tài khoản giữ user id, cảnh báo mất lịch sử. Cần bật Anonymous sign-ins + CAPTCHA trên Supabase; chưa kiểm cloud**

## Phiên C: Học hằng ngày
Xong khi: người dùng mới vào, học từ vựng theo bài, ôn câu sai và thấy mục tiêu ngày. **Trạng thái 16/12/2026: C1–C7 xong ở mức code + local test (PGlite + UI fixture); chưa apply 0006/seed 0003 mới lên Supabase, chưa kiểm Preview.**
- [x] C1 Import từ vựng N5–N1 từ nguồn mở — **code + local test, 16/12/2026**: `scripts/content/import-vocab.mjs` đọc CSV open-anki-jlpt-decks (MIT, commit 1ad6673; gốc tanos.co.uk/J. Waller) → `content/lessons/n{1-5}-vocab.json`: 8.034 từ, 323 bài (25 từ/bài), `source`/`license` trên từng bài, trùng giữa cấp giữ ở cấp thấp nhất. **Giới hạn:** nghĩa tiếng Anh (chưa có tiếng Việt); giấy phép gốc CC BY của tanos.co.uk **không xác minh được trực tiếp** (site không truy cập được lúc làm) — cần người phụ trách xác nhận trước khi apply lên production.
- [x] C2 Trang "Học": cấp độ → danh sách bài — **code + UI fixture, 16/12/2026**: `/study`, `/study/[level]`, `/lessons/[id]` (RPC `list_level_overview/list_lessons/get_lesson`, đọc được khi chưa đăng nhập); bài luyện N3 mở bằng StartForm; not-found tiếng Việt; loading/lỗi/rỗng.
- [x] C3 Từ vựng + thẻ ôn SRS — **code + PGlite + UI fixture, 16/12/2026**: migration 0006 (`study_cards`, hộp Leitner 0–6: 0/1/3/7/14/30/60 ngày), `enroll_lesson`, `due_cards`, `review_card`; `/review` Lại/Tốt/Dễ (phím Space,1–3), thẻ "Lại" về cuối lượt, lỗi lưu giữ nguyên thẻ.
- [x] C4 Sổ lỗi sai — **code + PGlite + UI fixture, 16/12/2026**: trigger `attempts` → `mistake_book` khi nộp (chỉ câu chọn sai, bỏ trống không tính; backfill lượt cũ), `/mistakes`, `answer_mistake` chỉ lộ đáp án/lời giải sau khi chọn; đúng 3 lần liên tiếp thì rời sổ.
- [x] C5 Trang "Hôm nay" — **code + PGlite + UI fixture, 16/12/2026**: `/today` mục tiêu ngày (`profiles.daily_goal`, 1–200, mặc định 10), streak, thẻ/câu sai đến hạn. Ngày tính theo giờ Việt Nam ở server (`app_today()`); mục tính khi chọn Tốt/Dễ hoặc đúng câu sai, mỗi mục một lần/ngày.
- [x] C6 Checklist hoàn thành bài — **code + UI fixture, 16/12/2026**: checklist từng từ (✓ đã học = đã ôn ≥1 lần), tiến độ bài/cấp, nhãn "Đã học xong". "Điểm học" hiểu là từng mục học; chưa có điểm số riêng.
- [x] C7 Tra cứu từ — **code + PGlite + UI fixture, 16/12/2026**: `/search` + `search_vocab` theo chữ Hán/kana/nghĩa (tiếng Anh), xếp khớp đúng/đầu từ trước, ký tự `%`/`_` đúng nghĩa đen, tối đa 30 kết quả. Chưa có tra Kanji riêng (phiên D1/D2); chưa tìm bằng romaji/tiếng Việt.
Kiểm thử C: npm test 31/31 (`tests/study.test.mjs` 8 test mới), `tests/ui/study.spec.ts` 10 case × 2 viewport; test:ui đủ bộ 68/68. Nav có 6 mục (tab bar 6 cột trên mobile).

## Phiên D: Kanji, ngữ pháp, ghi chú, tiến độ
- [x] D1 Import dữ liệu Kanji (KANJIDIC2) và nét viết (KanjiVG), kiểm tra giấy phép — **code + PGlite local, 17/12/2026**: `scripts/content/import-kanji.mjs` → 2.211 Kanji N5–N1 (223 bài × 10 chữ; N5 79, N4 166, N3 367, N2 367, N1 1.232) + `content/kanji/strokes.json` (2.211 chữ, KanjiVG r20260714); migration 0007 (`kanji_strokes`), seed 0004. **Giấy phép:** KANJIDIC2 CC BY-SA 4.0, KanjiVG CC BY-SA 3.0 (bắt buộc ghi công, chia sẻ tương tự — người phụ trách cần cân nhắc với CSDL/seed phát hành); danh sách cấp N lấy từ `jlpt_new` của kanji-data (MIT, gốc tanos.co.uk chưa xác minh). Nghĩa tiếng Anh.
- [x] D2 Trang Kanji: nghĩa, âm, thứ tự nét — **code + PGlite + UI fixture, 17/12/2026**: `/kanji/[character]` (âm On/Kun, số nét, `StrokeViewer` từng nét/phát lại, tắt phát tự động khi reduced-motion), bài Kanji trong `/lessons`, thẻ SRS cho Kanji, `search_kanji` (chữ, nghĩa, kana — hiragana khớp âm On) ở `/search`.
- [x] D3 Ngữ pháp: điểm ngữ pháp theo bài, ví dụ do bạn soạn/duyệt — **code + PGlite + UI fixture, 17/12/2026**: item `kind=grammar` (cấu tạo, ghi chú, ví dụ có cách đọc + bản dịch), 3 bài/20 điểm N5–N4 (`content/lessons/n{5,4}-grammar.json`) do dự án soạn, validator kiểm ví dụ. **Giới hạn:** chưa có giáo viên rà soát; mới N5–N4, N3–N1 chưa có.
- [x] D4 Ghi chú gắn với từng mục học — **code + PGlite + UI fixture, 17/12/2026**: `item_notes` + `save_item_note` (rỗng = xóa, riêng từng người), ghi chú ở bài học, trang Kanji và mặt sau thẻ ôn; test chủ sở hữu/quyền.
- [x] D5 Trang "Tiến độ" theo cấp độ và chủ đề — **code + PGlite + UI fixture, 17/12/2026**: `/progress` (RPC `progress_overview`): cấp độ × từ vựng/Kanji/ngữ pháp (đã học, trong hàng ôn, thuộc sâu hộp ≥4) và độ chính xác luyện đề theo `skill` (câu bỏ trống không tính). Truy cập từ /today và /study (nav vẫn 6 mục).
- [x] D6 Bật/tắt furigana toàn app — **code + UI fixture, 17/12/2026**: nút ở thanh bên/đầu trang, `<ruby>` ở danh sách từ, dòng đọc câu ví dụ; nhớ bằng localStorage, script đặt trước khi vẽ. **Giới hạn:** chỉ theo trình duyệt (chưa theo tài khoản); ruby gắn cả từ (không tách okurigana); đáp án cách đọc ở thẻ ôn luôn hiện.

## Phiên E: AI (Gemini)
Xong khi: AI chạy chỉ phía server, có hạn mức, test bằng mock, không lộ đáp án trước khi nộp.
- [x] E1 `lib/ai/provider` (Gemini), biến môi trường chỉ ở server, bảng `ai_usage` — **code + PGlite local, 25/12/2026**: `src/lib/ai/core.ts` (Gemini REST, khóa chỉ server, mock bị chặn ở production), migration `0008_ai_usage.sql` (`ai_usage`, `ai_limits`, `ai_cache`, `ai_drafts`). Đã gọi thật Gemini một lần (`gemini-3.5-flash-lite`, kết quả qua parser); chưa apply 0008 lên Supabase.
- [x] E2 Hạn mức theo người dùng và toàn app, xử lý 429, cache kết quả — **code + PGlite local, 25/12/2026**: 3/phút và 15/ngày mỗi người, 8/phút và 200/ngày toàn app (đặt thấp hơn free tier; số RPM/RPD thật chỉ xem được trong AI Studio, chưa đối chiếu); Google 429 → hoàn lượt + thông báo; cache theo người. `tests/ai-db.test.mjs`.
- [x] E3 "Hỏi AI" giải thích sau khi nộp bài (JSON schema, kiểm tra đầu ra) — **code + UI fixture, 25/12/2026**: nút "Hỏi AI" trong lời giải, chỉ lượt đã nộp, JSON schema + kiểm đầu ra chặt; `tests/ai.test.mjs`, `tests/ui/ai.spec.ts`.
- [x] E4 Tạo câu luyện thêm (lưu ở trạng thái nháp) — **code + PGlite + UI fixture, 25/12/2026**: tạo 3 câu theo cấp/chủ đề, lưu `ai_drafts` riêng (tối đa 20), xem đáp án khi mở, xóa được. Chưa đưa vào bộ đề thật (F5).
- [x] E5 Panel trợ lý bên phải — **code + UI fixture, 25/12/2026**: `AiAssistant` ở header/sidebar (panel phải ≥768px, bottom sheet mobile) gồm Sửa câu viết + Tạo câu luyện.
- [x] E6 Sửa câu viết tiếng Nhật — **code + UI fixture, 25/12/2026**: 2–400 ký tự, trả bản sửa + tối đa 5 lỗi + nhận xét.
- [x] E7 Cảnh báo free tier có thể dùng dữ liệu cải thiện sản phẩm Google — **code, 25/12/2026**: cảnh báo ở nút Hỏi AI, panel trợ lý và `/privacy`.
- [x] E8 Test với mock provider (không gọi API thật trong test) — **local test, 25/12/2026**: `tests/ai.test.mjs` 12 test (provider với fetch giả, parser, dịch vụ với RPC giả, mock) + UI dùng `AI_PROVIDER=mock`; test không gọi API thật.

## Phiên F: OCR → bộ đề riêng tư
- [x] F1 Bucket Storage riêng tư + chính sách truy cập, giới hạn dung lượng/định dạng — **quyết định thiết kế, 25/12/2026**: không dùng bucket Storage. Ảnh đi thẳng route → Gemini trong bộ nhớ và bị bỏ sau xử lý nên không có ảnh để lưu/xóa/rò rỉ; giảm bề mặt tấn công và bước dọn rác. Giới hạn dung lượng/định dạng thực thi ở route (4 MB; JPEG/PNG/WebP theo chữ ký byte). Nếu sau này cần giữ ảnh gốc thì mới thêm bucket.
- [x] F2 Route tải ảnh lên có kiểm tra phía server — **code + UI fixture, 25/12/2026**: `POST /api/ocr` (đăng nhập, kiểm Origin, 413 khi >4 MB, chữ ký byte, hạn mức `ocr`), `tests/ui/extras.spec.ts`.
- [x] F3 Gemini vision → JSON câu hỏi; văn bản trong ảnh coi là dữ liệu, không phải lệnh — **code + test mock, 25/12/2026**: Gemini nhận ảnh (inlineData) → JSON schema ≤10 câu; system prompt coi chữ trong ảnh là dữ liệu; parser chặt. Chưa thử ảnh đề thật với Gemini (chỉ test fetch giả/mock).
- [x] F4 Màn hình xem và sửa bản nháp — **code + UI fixture, 25/12/2026**: `/drafts/[id]` sửa nội dung, 4 lựa chọn, đáp án, lời giải; kiểm tra phía server (`valid_draft_questions`).
- [x] F5 Lưu thành bộ đề riêng tư (`visibility = private`, `source = ocr`) — **code + PGlite + UI fixture, 25/12/2026**: `create_private_set` → `practice_sets` (`owner_id`, `visibility=private`, `source=ocr|ai`), làm được như bộ khác; `/my-sets`. `tests/private-sets.test.mjs`.
- [x] F6 Xóa ảnh sau xử lý; cảnh báo bản quyền và dữ liệu cá nhân — **code, 25/12/2026**: ảnh không lưu; cảnh báo bản quyền/dữ liệu cá nhân/Google ở `/ocr`, điều khoản và riêng tư.
- [x] F7 Chịu lỗi: ảnh mờ, hết hạn mức, hết thời gian chạy hàm — **code + test mock, 25/12/2026**: ảnh sai định dạng/quá lớn/mờ (không có câu hợp lệ) → thông báo rõ và hoàn lượt; 429 → thông báo; hết thời gian (`maxDuration` 60 giây, timeout provider 25 giây). Chưa kiểm hết thời gian hàm thật trên Vercel.

## Phiên G: Hoàn thiện và deploy production
Xong khi: Production chạy ổn, có Preview đã kiểm, có kế hoạch quay lui.
- [x] G1 Trang "Nguồn và ghi công", điều khoản, chính sách riêng tư — **code + UI fixture, 25/12/2026**: `/sources` (KANJIDIC2, KanjiVG, từ vựng, nội dung tự soạn + giấy phép), `/terms`, `/privacy` (bản nháp, đã ghi chú cần rà soát pháp lý), liên kết ở chân trang chung; `tests/ui/legal.spec.ts`. **Giới hạn:** văn bản pháp lý chưa được người có chuyên môn duyệt; chưa có kênh liên hệ thật.
- [ ] G2 Biến môi trường trên Vercel (Preview/Production tách riêng); secret chỉ ở server — **tài liệu + `.env.example`, 25/12/2026** (`docs/RELEASE.md`). **Chưa đặt trên Vercel** (cần quyền dashboard/token).
- [ ] G3 Supabase Auth: Site URL, Redirect URLs cho Production + Preview, email xác nhận — **quy trình viết, 25/12/2026** (`docs/RELEASE.md`). Chưa cấu hình trên Supabase.
- [ ] G4 Áp migration lên Supabase production theo ledger (cần quyền riêng, sao lưu trước) — **quy trình viết, 25/12/2026**. **Chưa áp** (không có khóa quản trị DB trong môi trường này).
- [ ] G5 Kiểm tra RLS trên môi trường thật bằng tài khoản thử — **script `scripts/ops/verify-rls.mjs`, 25/12/2026**: chưa chạy trên cloud.
- [x] G6 Hiệu năng (Cache Components, Suspense), truy cập (a11y), lỗi 404/500 — **code + local test, 25/12/2026**: `/api/health`, `global-error.tsx`, 404/500 sẵn có, Suspense cho trang mới. Chưa đo hiệu năng trên Production.
- [ ] G7 Test e2e luồng chính trên Preview — **`playwright.preview.config.ts` + `tests/smoke/preview.spec.ts`, 25/12/2026**: chưa chạy trên Preview (Preview của Vercel bật bảo vệ; cần `PREVIEW_BYPASS_TOKEN`).
- [ ] G8 Giám sát: log lỗi, cảnh báo chi phí/hạn mức AI — **code + tài liệu, 25/12/2026**: log AI có cấu trúc không PII, truy vấn chi phí/hạn mức, `/api/health`. Chưa gắn cảnh báo thật.
- [ ] G9 Release production + kế hoạch quay lui — **quy trình + quay lui viết, 25/12/2026** (`docs/RELEASE.md`). Chưa phát hành.

## Phiên H: Sau V1 (chưa lên lịch)
- [x] H1 Đóng góp đề công khai: kiểm duyệt, mức tin cậy, báo cáo/gỡ bài, mở khóa tính năng — **code + PGlite + UI fixture, 25/12/2026**: `profiles.is_moderator` (chỉ SQL), mở khóa đề xuất sau 3 lượt nộp + tài khoản email, hàng chờ `/moderation`, duyệt/từ chối (cần lý do)/gỡ, báo cáo (3 người khác nhau → tự gỡ), `/community`. Chưa có thông báo cho tác giả, kháng nghị hay mức tin cậy nhiều bậc.
- [x] H2 Chia sẻ bộ đề bằng link — **code + PGlite + UI fixture, 25/12/2026**: `link_shared` + `/sets/[id]` (cần đăng nhập để làm bài; bảng không đọc trực tiếp được).
- [x] H3 Luyện nghe (TTS), tập viết Kanji — **code + UI fixture, 25/12/2026**: nút nghe (Web Speech API, ja-JP) ở từ vựng/ví dụ ngữ pháp (không ở thẻ ôn để khỏi lộ đáp án); khung tập viết Kanji (đếm nét, không chấm hình). Chưa kiểm giọng đọc trên thiết bị thật.
- [x] H4 PWA/smartphone — **code + test tệp tĩnh, 25/12/2026**: `manifest.ts`, icon 192/512/maskable, `sw.js` (chỉ cache tĩnh bất biến + trang ngoại tuyến), đăng ký ở production. Chưa cài thử trên điện thoại thật/Lighthouse.
- [x] H5 Đổi/thêm nhà cung cấp AI — **code + test fetch giả, 25/12/2026**: `AI_PROVIDER=openai` (Chat Completions tương thích OpenAI, có ảnh). Chưa gọi nhà cung cấp thật.
