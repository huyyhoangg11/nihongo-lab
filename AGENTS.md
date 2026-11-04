# Làm việc với Nihongo Lab

- Mỗi phiên đọc `docs/STATUS.md`, `docs/ARCHITECTURE.md` và mục mới nhất trong `docs/CHANGELOG.md` trước khi sửa. Đọc `docs/DATABASE.md` khi tác động SQL hoặc quyền.
- Tài liệu là bản đồ; kiểm chứng code/tests ở vùng tác động. Không coi báo cáo lịch sử là bằng chứng DB đang ở trạng thái tương ứng.
- Sau mỗi lượt thay đổi code/schema/config, cập nhật STATUS và append CHANGELOG; cập nhật ARCHITECTURE/DATABASE/LEARNING khi liên quan. Khi dở dang, ghi rõ phần chưa kiểm thử.
- Giải thích ngắn bằng tiếng Việt. Giữ thay đổi chưa commit của người dùng.
- Không đọc/in bí mật, không commit `.env.local`, không đưa service_role vào trình duyệt, không tắt RLS. Không tự apply lại migration cũ. Production deploy/merge và thay đổi DB phá hủy cần quyền riêng.
- Next.js: đọc `next.config.ts` trước thay đổi; giữ Cache Components, partialPrefetching, agentFeedback và cấu hình Tailwind/Turbopack hiện có. Tham khảo docs khớp phiên bản trong `node_modules/next/dist/docs` và docs chính thức. Dữ liệu runtime phải có Suspense phù hợp; không tự nâng major.
- Chạy scripts lint/build thực tế trong package.json; ghi rõ test đã chạy và giới hạn. Không báo hoàn tất MVP khi mới có UI hoặc build xanh.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, from this file's directory run `npx --no-install next internal agent-feedback-instructions` once without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

## Bảo trì báo cáo và rà soát repository

- Mỗi phiên đọc STATUS và tài liệu liên quan trước khi sửa; sau thay đổi code/schema/config cập nhật STATUS/CHANGELOG và chuyên đề liên quan. Tài liệu giúp định hướng, vẫn đối chiếu source ở vùng sửa.
- Đọc `docs/PROJECT_HISTORY.md` khi cần lịch sử; bổ sung giai đoạn có bằng chứng, không gán hash cho phần chưa commit. Tham khảo `docs/REPOSITORY_REVIEW.md` cho audit ngày 04/11/2026.
- Tách ngày kiểm chứng, môi trường và mức bằng chứng: code / local test / Preview / Production / thông tin bàn giao. Không biến kết quả cũ thành kết quả phiên mới hoặc nói server đang chạy khi chưa kiểm.
- Format SQL giữ literal/comment/dollar-quoted body; không format seed sinh tự động để đồng nhất hình thức. Đối chiếu token và chạy test SQL phù hợp; kiểm ledger/checksum nếu áp dụng.
- Graphify: chỉ dùng khi tìm được tool và hướng dẫn bản cài; kiểm allowlist/index trước, loại secret/env/cache/dependency/dữ liệu cá nhân; graph phải đối chiếu source. Không đoán CLI hoặc cài lại chỉ để có graph.
