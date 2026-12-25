# ROADMAP: mô hình nội dung và kế hoạch chuyển đổi schema

Cập nhật 14/12/2026. Phạm vi: B1 (mô hình), B2 (migration `0004`), B3 (RLS). Bằng chứng: code + PGlite local; chưa apply cloud.

## Mô hình

```mermaid
flowchart LR
  Level[levels N5..N1] --> Lesson[lessons: bài học]
  Lesson --> Item[items: mục học]
  Item -->|kind=question| Question[questions + answer_keys]
  Set[practice_sets] -. backfill 1-1 .-> Lesson
```

- **Cấp độ (`levels`)**: N5…N1, bảng tham chiếu cố định, đọc công khai.
- **Bài (`lessons`)**: nhóm mục học theo cấp độ, có `position` trong cấp. Mỗi `practice_sets` hiện có sinh đúng một bài (`lessons.practice_set_id`, unique) để dữ liệu cũ không bị mất.
- **Mục học (`items`)**: `kind` ∈ `vocab | kanji | grammar | question`. `vocab/kanji/grammar` lưu nội dung trong `content jsonb` (object, kiểm tra ở `content/` trước khi sinh seed). `question` chỉ trỏ `question_id`; đáp án vẫn nằm ở `answer_keys` và không bao giờ lộ qua `items`.
- Mọi bài/mục có `source`, `license`, `status` (draft/published/archived), `owner_id` (NULL = nội dung chung của Nihongo Lab; có giá trị = đề riêng tư cho phiên F). Mục `published` bắt buộc có `source` và `license`. Trigger ép `items.owner_id` bằng chủ của bài.

## Quyền (B3)

| Đối tượng | anon | authenticated | Ghi từ web |
| --- | --- | --- | --- |
| levels | đọc | đọc | không |
| lessons/items `published`, `owner_id IS NULL` | đọc | đọc | không |
| lessons/items riêng (`owner_id = uid`) mọi trạng thái | không | chủ đọc | không (phiên F thêm RPC) |
| Đáp án câu hỏi | không | chỉ qua RPC làm bài | không |

Nội dung được nạp bằng seed/migration với quyền quản trị; không cấp INSERT/UPDATE/DELETE cho vai trò web.

## Kế hoạch chuyển đổi (không phá dữ liệu)

1. `0004` chỉ **thêm** bảng/hàm; không đổi bảng cũ. RPC làm bài (`start/get/submit_attempt`) vẫn chạy trên `practice_sets`/`questions`.
2. `0004` gọi `public.sync_lessons_from_practice_sets()` (idempotent, `ON CONFLICT DO NOTHING`): tạo bài + mục `question` cho từng bộ đã published. Bộ draft sinh bài draft.
3. DB mới: chạy 0001→0005 rồi seed 0001→0003 (seed 0003 gọi lại hàm đồng bộ và nạp bài từ `content/lessons/`).
4. Phiên C đọc `lessons/items` cho trang Học; phiên làm bài vẫn dùng `practice_sets` cho tới khi có quyết định riêng gộp hai luồng. Chưa xóa `practice_sets`.
5. Rollback `0004`: chỉ `DROP` các bảng/hàm mới (không có bảng cũ phụ thuộc), an toàn khi chưa có dữ liệu người dùng trong bảng mới.

## Quyết định B8 — làm thử không đăng nhập

Chọn **Supabase anonymous sign-in**, không lưu cục bộ. Lý do: chấm điểm và đáp án phải ở server; người dùng thử vẫn là `authenticated` nên toàn bộ RLS/RPC hiện có dùng lại; chuyển thành tài khoản thật bằng `updateUser({email,password})` giữ nguyên lịch sử. Điều kiện vận hành: bật *Allow anonymous sign-ins* trong Supabase, bật CAPTCHA/giới hạn tốc độ, dọn tài khoản ẩn danh cũ (SQL mẫu ở DATABASE.md). Chưa kiểm cloud.
