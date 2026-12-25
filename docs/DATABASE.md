# Database

Rà soát cập nhật 04/11/2026. Baseline SQL: `db/migrations/0001_initial.sql`, `0002_practice_sets_read_policy.sql`.

## Baseline SQL 0001/0002 (bổ sung 0003 ở cuối tài liệu)

| Bảng | Quan hệ/ràng buộc chính |
| --- | --- |
| profiles | PK id → auth.users, CASCADE; tên trim 1–100; target_level N5…N1 |
| practice_sets | UUID PK; title trim 1–200; level N5…N1; status draft/published/archived |
| questions | UUID PK; prompt không rỗng; level; skill grammar/vocabulary/kanji/reading; status; source_note |
| question_options | FK question CASCADE; content không rỗng; position 1–4; UNIQUE(question_id,position), UNIQUE(question_id,id) |
| answer_keys | PK/FK question CASCADE; explanation không rỗng; FK(question_id,correct_option_id) → option đúng câu, NO ACTION |
| practice_set_questions | PK(set,question); hai FK RESTRICT; position >0 và UNIQUE(set,position) |
| attempts | FK profile CASCADE, set RESTRICT; UNIQUE(id,set); trạng thái in_progress/submitted; CHECK điểm/null/thời gian nhất quán |
| attempt_answers | PK(attempt,question); FK ghép tới attempt/set CASCADE, set/question RESTRICT, question/option RESTRICT; is_correct=true cần lựa chọn |

Attempt đang làm: submitted_at/correct_count/total_count đều NULL. Đã nộp: có thời điểm >= started_at, total_count >0, correct_count từ 0 tới total_count. CHECK không tự tính điểm và không ngăn sửa lượt đã nộp. selected_option_id NULL được phép.

Index bổ sung: `idx_attempts_user_started` (user_id,started_at DESC), `idx_attempts_practice_set` (practice_set_id), `idx_set_questions_question` (question_id), `idx_attempt_answers_set_question` (practice_set_id,question_id), `idx_attempt_answers_selected_option` (question_id,selected_option_id), `idx_answer_keys_selected_option` (question_id,correct_option_id). PK/UNIQUE còn tự tạo index tương ứng.

## GRANT/RLS baseline 0001/0002

0001 bật RLS cả 8 bảng, REVOKE ALL khỏi PUBLIC/anon/authenticated. 0002 cấp USAGE schema public, SELECT practice_sets cho anon/authenticated; policy `practice_sets_read_published` chỉ cho status='published'.

| Vai trò | Đọc | Ghi |
| --- | --- | --- |
| anon/authenticated | Metadata practice_sets published, mọi level theo RLS; app lọc N3 | Không có quyền ghi từ SQL hiện tại |
| anon/authenticated trên 7 bảng còn lại | Không có GRANT/policy cho phép ở baseline | Không có GRANT/policy cho phép ở baseline |
| Quản trị qua DataGrip | Theo quyền kết nối thực tế, chưa kiểm tra phiên này | Apply thủ công theo bàn giao |

Ở baseline 0001/0002 chưa có trigger tạo profile, owner policies, quyền đọc câu/options, RPC chấm, khóa nộp, snapshot/version. Không mở answer_keys trước nộp. Position 1–4 chỉ đảm bảo tối đa 4 lựa chọn, không đảm bảo đủ 4. Chưa kiểm tra điều kiện xuất bản (đủ câu/option/answer/explanation).

## Seed và bằng chứng apply

`db/seeds/0001_practice_sets_demo.sql`: UUID 11111111-1111-4111-8111-111111111111 published, UUID 22222222-2222-4222-8222-222222222222 draft, cả hai N3. ON CONFLICT(id) DO NOTHING không cập nhật bản ghi đã tồn tại. Seed không tạo câu hỏi.

- **Theo bàn giao:** 0001, 0002 và seed đã apply trên Supabase qua DataGrip; RLS true cả 8; thử SET LOCAL ROLE anon trả một bộ.
- **Quan sát trực tiếp 02/11:** endpoint production trả 200 và một bộ published demo. Điều này xác minh runtime đọc được metadata; không chứng minh toàn bộ schema/policy hoặc dữ liệu draft thực sự tồn tại.
- **Chưa kiểm chứng trực tiếp:** catalog DB, migration history, số câu thực tế, cấu hình backup/restore. Không kết nối SQL/CLI vào DB trong phiên. Không apply migration nào.

## Quy trình hiện tại

1. Đọc SQL, xác định đúng DB/project và vai trò; kiểm tra trạng thái trước khi chạy. Không chạy lại file cũ chỉ vì chưa có migration history.
2. Tạo file migration số kế tiếp; review tác động và dự kiến rollback. Ưu tiên DB tách biệt cho kiểm thử, xác minh backup trước thay đổi có rủi ro.
3. Người vận hành apply qua DataGrip theo quyền đã cấp; các file hiện tại có BEGIN/COMMIT. Ghi tên file, DB đích, thời gian và kết quả vào CHANGELOG/STATUS.
4. Kiểm tra catalog, GRANT và RLS dưới anon/authenticated; không chỉ kiểm bằng tài khoản admin. Khi có owner policy, kiểm thử hai user riêng.

Chưa có migration runner/CI hoặc bằng chứng migration history Supabase CLI. Preview và production có thể chung DB, nên migration ảnh hưởng cả hai. Backup/restore chưa có bằng chứng setup hay diễn tập; không mặc định đã an toàn.

## Bổ sung 02/11/2026 — migration 0003 (chỉ apply local test)

`0003_auth_practice.sql` không thêm bảng; vẫn 8 bảng. Thêm `attempts.content_snapshot` (đề + key + giải thích) và `answers_snapshot` (lựa chọn lúc nộp), hai cột JSONB **không cấp SELECT cho web**. Lượt cũ không có snapshot không được mở/chấm bằng RPC mới. `attempt_answers` giữ nguyên cho dữ liệu cũ, luồng MVP mới lưu lựa chọn trong snapshot để không phụ thuộc FK nội dung hiện tại; đây là quyết định thiết kế có chủ ý.

- Trigger `on_auth_user_created` tạo profile, tên rỗng fallback “Người học”, trim/cắt 100 ký tự; backfill user cũ chưa có profile. User không có quyền sửa profile ở bản đầu.
- `profiles_read_own` + SELECT; `attempts_read_own` + SELECT **chỉ 8 cột metadata**, không SELECT toàn bảng. Không cấp quyền ghi trực tiếp attempts/attempt_answers.
- `uq_open_attempt` unique partial (user_id,practice_set_id) WHERE in_progress. Preflight phải kiểm tra lượt trùng trước apply; xem SETUP.
- `list_practice_sets`: anon/authenticated chỉ nhận metadata published N3, số câu và ready. Ready yêu cầu 1–100 câu, mọi câu published, đúng 4 options, có key/giải thích. Không tự sửa flag published; demo vẫn published nhưng ready=false và start bị từ chối.
- `start_attempt`: kiểm auth.uid, advisory transaction lock theo user/set, tái sử dụng lượt đang làm, chụp nội dung nhất quán bằng một SELECT.
- `get_attempt`: chỉ chủ sở hữu; loại key/explanation khi chưa nộp, trả snapshot đầy đủ sau nộp.
- `submit_attempt`: khóa row FOR UPDATE, kiểm chủ sở hữu, validate câu/option từ snapshot, bỏ trống tính sai, tự tính điểm. Cập nhật trạng thái/điểm/lựa chọn trong cùng transaction. Đã nộp thì trả kết quả cũ; web không có quyền update ngoài RPC.
- Các RPC có SECURITY DEFINER + search_path rỗng, tên bảng/schema đầy đủ. Hàm nội bộ practice_content/content_ready và trigger function bị REVOKE khỏi PUBLIC/anon/authenticated. Không cấp quyền đọc trực tiếp questions/options/answer_keys; đọc câu qua RPC sở hữu lượt để không rò đáp án.

`0002_n3_starter.sql` seed 3 bộ x 10 câu từ `content/practice/n3-starter.json`, sinh bằng `npm run seed:generate`. ID ổn định, không ghi đè dữ liệu đã tồn tại. Sửa JSON rồi generate chỉ đổi file SQL, không tự cập nhật bản ghi cloud đã seed; cần migration nội dung riêng.

Đã apply 0001/0002/0003 và hai seed trên PGlite tạm để test. **Chưa apply 0003/seed N3 lên Supabase cloud.** PGlite test quyền hai user; chưa kiểm race với nhiều kết nối PostgreSQL thật hoặc PostgREST cloud. Backup/restore vẫn chưa xác minh.

## Rà soát 04/11/2026

Chỉ định dạng ngoài literal/comment/dollar body của 0001/0002/0003 và seed demo. Mọi token/case và 7 body giữ nguyên; seed N3 sinh tự động giữ nguyên byte. Token scan trước/sau bằng nhau; PostgreSQL PGlite test 10/10 ngoài sandbox. Không apply SQL cloud. Bằng chứng chi tiết ở REPOSITORY_REVIEW.

Không thấy runner/checksum ledger trong repo. Việc format đổi hash byte của migration; không dùng thay đổi này làm lý do apply lại trên Supabase. Ledger ngoài repo chưa xác minh, nếu có cần đối chiếu trước thao tác.

Quyền sau 0003: anon gọi list RPC và đọc metadata published; authenticated thêm SELECT profile own, SELECT các cột metadata attempts own, EXECUTE start/get/submit theo owner. Không quyền ghi trực tiếp tám bảng; không quyền SELECT snapshot/answer_keys/questions/options từ web. Definer RPC đọc nội dung bằng quyền hàm, phải có filter/owner check riêng; RLS không thay thế các kiểm tra này.

Phát hiện chưa sửa: get_attempt aggregate câu chưa chỉ rõ ORDER BY; start_attempt có thể trả lượt legacy in_progress không snapshot rồi get_attempt từ chối. Chưa có dữ liệu cloud để xác minh các tình huống đó. Xem REPOSITORY_REVIEW và review nghiệp vụ ở lượt riêng.

## 14/12/2026 — migration 0004 mô hình nội dung (chỉ local PGlite)

Thêm 3 bảng (tổng 11): `levels` (N5…N1), `lessons`, `items` (kind vocab/kanji/grammar/question). Mô hình và kế hoạch chuyển đổi: [ROADMAP](ROADMAP.md). Không sửa bảng cũ; RPC làm bài không đổi.

- `lessons`: `owner_id` NULL = nội dung chung; `practice_set_id` unique nối với bộ cũ; unique `(level, position)` cho nội dung chung; published bắt buộc `source` + `license`.
- `items`: `content jsonb` kiểm khóa theo kind (CHECK), `question_id` bắt buộc đúng khi kind=question, unique `(lesson_id, position)`; trigger `items_sync_owner` ép `owner_id` theo bài (không tự lan khi đổi chủ bài).
- `sync_lessons_from_practice_sets()` idempotent, REVOKE khỏi web; bộ published nhưng chưa có câu → bài `draft`. Seed `0003_lessons.sql` (sinh tự động) gọi lại hàm và nạp bài từ `content/lessons/`.
- RLS: `levels` đọc công khai; `lessons/items` anon+authenticated đọc `published AND owner_id IS NULL`, chủ đọc bài/mục riêng; không GRANT ghi. Mục `question` không chứa đáp án; `answer_keys/questions` vẫn đóng.
- Test: `tests/content-model.test.mjs` (backfill idempotent, anon/user A/B, hằng ràng buộc, không ghi từ web). Chưa apply cloud; thứ tự 0004 sau 0003, seed 0002 → 0003. Checksum seed 0002 đổi do dòng chú thích đường dẫn (chưa apply cloud).
- Dọn tài khoản ẩn danh (dùng cho B8, chưa chạy): `DELETE FROM auth.users WHERE is_anonymous AND created_at < now() - interval '30 days';` — chạy bằng quyền quản trị, kiểm số dòng bằng SELECT trước.

## 14/12/2026 — migration 0005 nháp đáp án (chỉ local PGlite)

- `attempts.draft_answers jsonb` — không GRANT cột; đọc/ghi chỉ qua RPC chủ sở hữu. Nháp bị xóa khi nộp.
- `save_attempt_draft(p_attempt, p_answers)`: SECURITY DEFINER, FOR UPDATE, owner + in_progress; kiểm câu/lựa chọn qua `validate_attempt_answers` (dùng chung với submit). Ghi thay toàn bộ nháp. EXECUTE chỉ authenticated.
- `get_attempt`: `answers` = nháp khi đang làm, `answers_snapshot` khi đã nộp; câu sắp theo thứ tự snapshot (sửa phát hiện review 04/11). Không trả key/giải thích trước nộp.
- `start_attempt`: lượt đang làm chưa có snapshot (legacy) được gắn nội dung hiện tại thay vì dẫn tới LEGACY_ATTEMPT (sửa phát hiện review). Cần bộ bài còn `ready`.
- Test: `tests/attempt-drafts.test.mjs` (5). Apply sau 0004; không có thay đổi phá hủy. Chưa apply cloud.
- B8: người dùng ẩn danh là vai trò `authenticated` với `is_anonymous=true`; profile do trigger tạo như thường. Dọn định kỳ xem mục 0004.

## 16/12/2026 — migration 0006 học hằng ngày (chỉ local PGlite)

- Bảng mới (RLS bật; authenticated chỉ SELECT dòng của mình, không INSERT/UPDATE/DELETE): `study_cards(user,item,box 0–6,due_on,reps,lapses)`, `mistake_book(user,question,wrong_count,box,due_on,resolved)`, `review_log(kind card|mistake, rating)`. Cột `profiles.daily_goal` 1–200 (không GRANT UPDATE; đổi qua `set_daily_goal`).
- Trigger `attempts_record_mistakes` (AFTER UPDATE OF status → submitted) ghi câu chọn sai vào sổ; bỏ trống không tính; migration backfill các lượt đã nộp. `record_attempt_mistakes` không cấp cho web.
- RPC jsonb. Anon+authenticated (SECURITY DEFINER, tự lọc published/owner NULL và chỉ ghép tiến độ `auth.uid()`): `list_level_overview`, `list_lessons`, `get_lesson`; `search_vocab` (invoker). Chỉ authenticated: `enroll_lesson`, `due_cards`, `review_card` (chỉ thẻ đến hạn), `mistake_reviews` (không trả key), `answer_mistake` (trả key/lời giải sau khi chọn), `set_daily_goal`, `today_summary`.
- `app_today()` = ngày theo Asia/Ho_Chi_Minh; khoảng cách hộp `srs_interval`: 0,1,3,7,14,30,60 ngày. Apply sau 0005, không phá hủy; rollback: DROP trigger/hàm/bảng mới và cột `daily_goal`.
- Seed 0003 nay 8.034 mục vocab: vị trí bài từ vựng = max(vị trí bài luyện cùng cấp) + position trong content. Test: `tests/study.test.mjs`. Chưa apply cloud; `search_vocab` dùng ILIKE (chưa index trigram).

## 17/12/2026 — migration 0007 Kanji, ngữ pháp, ghi chú, tiến độ (chỉ local PGlite)

- Bảng mới (RLS bật): `kanji_strokes(character, paths jsonb, source, license)` đọc công khai, không ghi từ web; `item_notes(user,item,body ≤2000)` authenticated chỉ SELECT dòng của mình, ghi qua `save_item_note` (rỗng = xóa; chỉ mục xuất bản của bài chung).
- Mục `kind` = `vocab|kanji|grammar` dùng chung `study_cards`. `CREATE OR REPLACE` cùng chữ ký: `list_level_overview` (+`kanji_count`,`grammar_count`), `list_lessons` (`vocab_count`→`item_count`, +`kind`), `get_lesson` (mọi loại mục, `content` đầy đủ cho Kanji/ngữ pháp, `note`), `enroll_lesson`, `due_cards` (+`kind`,`note`). Hàm mới: `item_term`, `item_reading`, `get_kanji`, `search_kanji` (anon+authenticated), `save_item_note`, `progress_overview` (authenticated).
- Vị trí bài trong cấp: từ vựng = base+n, Kanji = base+1000+n, ngữ pháp = base+2000+n (content: `position`). Seed 0004 nạp nét viết. Nguồn: KANJIDIC2 (CC BY-SA 4.0), cấp N theo kanji-data (MIT; gốc tanos.co.uk chưa xác minh), KanjiVG r20260714 (CC BY-SA 3.0). Ngữ pháp N5/N4 (20 điểm) do dự án biên soạn, cần giáo viên rà soát.
- Apply sau 0006; không phá hủy; rollback: DROP hàm/bảng mới, khôi phục 5 hàm từ 0006. Test: `tests/kanji-grammar.test.mjs`. Chưa apply cloud; `search_kanji` quét tuần tự ~2.200 dòng.

## 25/12/2026 — migration 0008 AI: hạn mức, cache, bản nháp (chỉ local PGlite)
- Bảng `ai_limits` (1 dòng: 3/phút và 15/ngày mỗi người; 8/phút và 200/ngày toàn app; chỉnh bằng SQL), `ai_usage` (pending/ok/error/rate_limited; chỉ pending+ok tính hạn mức), `ai_cache` (riêng từng người), `ai_drafts` (tối đa 20/người). Web chỉ SELECT dòng của mình; ghi qua RPC SECURITY DEFINER `ai_reserve`, `ai_finish`, `save_ai_draft`, `list_ai_drafts`, `delete_ai_draft` (EXECUTE chỉ `authenticated`).
- Ngày tính theo giờ Thái Bình Dương (Google đặt lại RPD nửa đêm giờ đó). `tests/ai-db.test.mjs` 8 test: giới hạn người/app/phút/ngày, hoàn lượt khi lỗi/429, cache riêng tư, cô lập chủ sở hữu, không ghi trực tiếp, anon bị chặn. **Chưa apply cloud.**

## 25/12/2026 — migration 0009 bộ đề riêng, chia sẻ, đóng góp có kiểm duyệt (chỉ local PGlite)
- `practice_sets` thêm `owner_id, source, link_shared, visibility, moderation, moderation_note` (CHECK: bộ chung không có owner; công khai chỉ khi `approved`); `profiles.is_moderator` (web không UPDATE được); bảng `set_reports`. Policy đọc `practice_sets` đổi thành `status='published' AND owner_id IS NULL` + đọc bộ của mình; bộ người dùng chỉ đi qua RPC.
- `can_access_set` + `practice_content` (CREATE OR REPLACE) cho phép: bộ chung N3, chủ sở hữu, bộ chia sẻ link, bộ đã duyệt công khai; `list_practice_sets`/`sync_lessons_from_practice_sets` chỉ lấy bộ chung. `start_attempt` không đổi (lượt đang làm vẫn tiếp tục từ snapshot).
- RPC: `create_private_set`, `list_my_sets`, `archive_my_set`, `set_link_sharing`, `get_set_info`, `my_trust`, `submit_for_review`, `list_community_sets` (anon được), `list_pending_sets`/`review_set`/`moderate_remove` (chỉ moderator), `report_set` (3 người khác nhau → `removed`), `get/update_ai_draft`, `save_ai_draft` thêm `p_source`. `valid_draft_questions` kiểm cấu trúc ở phía DB.
- `tests/private-sets.test.mjs` 10 test (cách ly chủ sở hữu/anon, link, trust, kiểm duyệt, báo cáo, lưu trữ, không tự nâng quyền). Stub `auth.users` của PGlite thêm `is_anonymous`. **Chưa apply cloud.**
