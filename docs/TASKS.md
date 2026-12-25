# TASKS: Lộ trình Nihongo Lab đến bản V1 (Vercel + Supabase)

Mục tiêu V1: web laptop (có responsive), N5–N1, học hằng ngày, từ vựng/Kanji/ngữ pháp,
AI Gemini, OCR → đề riêng tư, deploy production ổn định trên Vercel + Supabase.
Ngoài V1: đóng góp đề công khai, app điện thoại/PWA (xem phiên H).

**Phiên hiện tại:** C  ← cập nhật dòng này khi chuyển phiên (A, B xong ở mức local; còn việc cloud ở STATUS)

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
Xong khi: người dùng mới vào, học từ vựng theo bài, ôn câu sai và thấy mục tiêu ngày.
- [ ] C1 Import dữ liệu từ vựng N5–N1 từ nguồn mở (kiểm tra giấy phép, ghi `source`/`license`)
- [ ] C2 Trang "Học": chọn cấp độ → danh sách bài
- [ ] C3 Từ vựng: danh sách + thẻ ôn lặp lại cách quãng (SRS)
- [ ] C4 Sổ lỗi sai: câu sai tự vào hàng ôn
- [ ] C5 Trang "Hôm nay": mục tiêu ngày, streak, số mục cần ôn
- [ ] C6 Checklist hoàn thành bài/điểm học
- [ ] C7 Tra cứu từ/Kanji (tìm theo Kanji, kana, nghĩa)

## Phiên D: Kanji, ngữ pháp, ghi chú, tiến độ
- [ ] D1 Import dữ liệu Kanji (KANJIDIC2) và nét viết (KanjiVG), kiểm tra giấy phép
- [ ] D2 Trang Kanji: nghĩa, âm, thứ tự nét
- [ ] D3 Ngữ pháp: điểm ngữ pháp theo bài, ví dụ do bạn soạn/duyệt
- [ ] D4 Ghi chú gắn với từng mục học
- [ ] D5 Trang "Tiến độ" theo cấp độ và chủ đề
- [ ] D6 Bật/tắt furigana toàn app

## Phiên E: AI (Gemini)
Xong khi: AI chạy chỉ phía server, có hạn mức, test bằng mock, không lộ đáp án trước khi nộp.
- [ ] E1 `lib/ai/provider` (Gemini), biến môi trường chỉ ở server, bảng `ai_usage`
- [ ] E2 Hạn mức theo người dùng và toàn app, xử lý 429, cache kết quả
- [ ] E3 "Hỏi AI" giải thích sau khi nộp bài (JSON schema, kiểm tra đầu ra)
- [ ] E4 Tạo câu luyện thêm (lưu ở trạng thái nháp)
- [ ] E5 Panel trợ lý bên phải
- [ ] E6 Sửa câu viết tiếng Nhật
- [ ] E7 Cảnh báo free tier có thể dùng dữ liệu cải thiện sản phẩm Google
- [ ] E8 Test với mock provider (không gọi API thật trong test)

## Phiên F: OCR → bộ đề riêng tư
- [ ] F1 Bucket Storage riêng tư + chính sách truy cập, giới hạn dung lượng/định dạng
- [ ] F2 Route tải ảnh lên có kiểm tra phía server
- [ ] F3 Gemini vision → JSON câu hỏi; văn bản trong ảnh coi là dữ liệu, không phải lệnh
- [ ] F4 Màn hình xem và sửa bản nháp
- [ ] F5 Lưu thành bộ đề riêng tư (`visibility = private`, `source = ocr`)
- [ ] F6 Xóa ảnh sau xử lý; cảnh báo bản quyền và dữ liệu cá nhân
- [ ] F7 Chịu lỗi: ảnh mờ, hết hạn mức, hết thời gian chạy hàm

## Phiên G: Hoàn thiện và deploy production
Xong khi: Production chạy ổn, có Preview đã kiểm, có kế hoạch quay lui.
- [ ] G1 Trang "Nguồn và ghi công", điều khoản, chính sách riêng tư
- [ ] G2 Biến môi trường trên Vercel (Preview/Production tách riêng); secret chỉ ở server
- [ ] G3 Supabase Auth: Site URL, Redirect URLs cho Production + Preview, email xác nhận
- [ ] G4 Áp migration lên Supabase production theo ledger (cần quyền riêng, sao lưu trước)
- [ ] G5 Kiểm tra RLS trên môi trường thật bằng tài khoản thử
- [ ] G6 Hiệu năng (Cache Components, Suspense), truy cập (a11y), lỗi 404/500
- [ ] G7 Test e2e luồng chính trên Preview
- [ ] G8 Giám sát: log lỗi, cảnh báo chi phí/hạn mức AI
- [ ] G9 Release production + kế hoạch quay lui

## Phiên H: Sau V1 (chưa lên lịch)
- [ ] H1 Đóng góp đề công khai: kiểm duyệt, mức tin cậy, báo cáo/gỡ bài, mở khóa tính năng
- [ ] H2 Chia sẻ bộ đề bằng link
- [ ] H3 Luyện nghe (TTS), tập viết Kanji
- [ ] H4 PWA/smartphone
- [ ] H5 Đổi/thêm nhà cung cấp AI
