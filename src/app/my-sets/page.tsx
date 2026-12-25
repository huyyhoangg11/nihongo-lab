import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { MySetControls, type MySet } from "@/components/set-actions";
import { StartForm } from "@/components/start-form";
import { Empty, ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { rpcJson } from "@/lib/study/data";

export const metadata: Metadata = { title: "Bộ đề của tôi" };
type Draft = { id: string; level: string; topic: string; source: string; questions: unknown[] };
type Trust = { unlocked: boolean; submitted_attempts: number; required: number; is_moderator: boolean };

async function Content() {
  const { client } = await requireUser();
  let sets: MySet[], drafts: Draft[], trust: Trust;
  try {
    [sets, drafts, trust] = await Promise.all([rpcJson<MySet[]>(client, "list_my_sets"), rpcJson<Draft[]>(client, "list_ai_drafts"), rpcJson<Trust>(client, "my_trust")]);
  } catch { return <LoadError href="/my-sets" title="Chưa tải được bộ đề của bạn" />; }
  return <div className="space-y-8">
    <section aria-labelledby="drafts-h" className="space-y-3">
      <h2 id="drafts-h" className="text-heading font-semibold">Bản nháp</h2>
      {drafts.length === 0 ? <p className="text-detail text-text-muted">Chưa có bản nháp. Tạo từ <Link className="font-semibold text-primary-pressed underline" href="/ocr">ảnh đề</Link> hoặc từ Trợ lý AI.</p> :
        <ul aria-label="Bản nháp" className={`${cardClass} divide-y divide-border`}>{drafts.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 px-5 py-4">
          <span>{d.level} · {d.topic} <span className="text-detail text-text-muted">({d.questions.length} câu, {d.source === "ocr" ? "từ ảnh" : "AI"})</span></span>
          <Link className="button quiz-cancel" href={`/drafts/${d.id}`}>Sửa và lưu</Link></li>)}</ul>}
    </section>
    <section aria-labelledby="sets-h" className="space-y-3">
      <h2 id="sets-h" className="text-heading font-semibold">Bộ đề riêng</h2>
      {sets.length === 0 ? <Empty title="Chưa có bộ đề riêng" action={<Link className="button" href="/ocr">Chụp đề thành bộ đề</Link>}>Biến bản nháp thành bộ đề để luyện như các bộ khác.</Empty> :
        <ul aria-label="Bộ đề riêng" className="space-y-3">{sets.map((s) => <li key={s.id} className={`${cardClass} space-y-3 p-5`}>
          <div className="flex flex-wrap items-start justify-between gap-3"><h3 className="min-w-0 break-words text-heading font-semibold">{s.title}</h3>{s.moderation !== "removed" && <StartForm id={s.id} />}</div>
          <MySetControls set={s} unlocked={trust.unlocked} />
        </li>)}</ul>}
    </section>
    {trust.is_moderator && <p className="text-detail"><Link className="font-semibold text-primary-pressed underline" href="/moderation">Mở trang kiểm duyệt</Link></p>}
  </div>;
}

export default function MySetsPage() {
  return <Shell title="Bộ đề của tôi"><Suspense fallback={<ListSkeleton rows={3} label="Đang tải bộ đề…" />}><Content /></Suspense></Shell>;
}
