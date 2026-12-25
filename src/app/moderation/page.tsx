import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModerationControls } from "@/components/set-actions";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { rpcJson } from "@/lib/study/data";

export const metadata: Metadata = { title: "Kiểm duyệt" };
type Pending = { id: string; title: string; level: string; source: string; reports: number; questions: { prompt: string; options: string[]; correct: string; explanation: string }[] };

async function Content() {
  const { client } = await requireUser();
  const trust = await rpcJson<{ is_moderator: boolean }>(client, "my_trust").catch(() => null);
  if (!trust?.is_moderator) notFound();
  let rows: Pending[];
  try { rows = await rpcJson<Pending[]>(client, "list_pending_sets"); } catch { return <LoadError href="/moderation" title="Chưa tải được danh sách chờ duyệt" />; }
  if (rows.length === 0) return <Empty title="Không có bộ nào chờ duyệt">Các đề xuất mới sẽ hiện ở đây.</Empty>;
  return <ul aria-label="Bộ chờ duyệt" className="space-y-4">{rows.map((s) => <li key={s.id} className={`${cardClass} space-y-3 p-5`}>
    <h2 className="break-words text-heading font-semibold">{s.title}</h2>
    <p className="text-detail text-text-muted">{s.level} · {s.questions.length} câu · {s.source === "ocr" ? "từ ảnh (kiểm tra bản quyền)" : "AI"} · {s.reports} báo cáo</p>
    <details><summary className="cursor-pointer font-semibold">Xem nội dung</summary>
      <ol className="mt-2 space-y-3">{s.questions.map((q, i) => <li key={i} className="rounded-control bg-surface-2 p-3 text-detail"><p lang="ja">{i + 1}. {q.prompt}</p>
        <p lang="ja" className="text-text-muted">{q.options.join(" / ")}</p><p>Đáp án: <span lang="ja" className="font-semibold">{q.correct}</span> — {q.explanation}</p></li>)}</ol></details>
    <ModerationControls id={s.id} />
  </li>)}</ul>;
}

export default function ModerationPage() {
  return <Shell title="Kiểm duyệt bộ đề"><Suspense fallback={<ListSkeleton rows={2} label="Đang tải…" />}><Content /></Suspense></Shell>;
}
