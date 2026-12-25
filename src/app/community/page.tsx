import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { UUID, rpcJson, studyClient } from "@/lib/study/data";

export const metadata: Metadata = { title: "Bộ đề cộng đồng" };
type Row = { id: string; title: string; level: string; source: string; question_count: number };

async function Content() {
  let rows: Row[];
  try { const { client } = await studyClient(); rows = await rpcJson<Row[]>(client, "list_community_sets"); } catch { return <LoadError href="/community" title="Chưa tải được bộ đề cộng đồng" />; }
  if (rows.length === 0) return <Empty title="Chưa có bộ đề cộng đồng">Bộ đề do người dùng đề xuất sẽ xuất hiện ở đây sau khi được kiểm duyệt.</Empty>;
  return <ul aria-label="Bộ đề cộng đồng" className={`${cardClass} divide-y divide-border overflow-hidden`}>
    {rows.filter((r) => UUID.test(r.id)).map((r) => <li key={r.id}><Link className="flex min-h-[72px] items-center justify-between gap-4 px-5 py-4 hover:bg-surface-2 focus-visible:bg-surface-2" href={`/sets/${r.id}`}>
      <span className="min-w-0"><span className="block break-words font-semibold">{r.title}</span><span className="text-detail text-text-muted">{r.level} · {r.question_count} câu · {r.source === "ocr" ? "từ ảnh" : "AI"}</span></span>
      <span aria-hidden="true" className="text-xl text-text-muted">›</span></Link></li>)}
  </ul>;
}

export default function CommunityPage() {
  return <Shell title="Bộ đề cộng đồng">
    <p className="-mt-2 text-text-muted">Bộ đề do người dùng đóng góp và đã được người kiểm duyệt xem qua. Nội dung không do Nihongo Lab biên soạn; nếu thấy sai hoặc vi phạm, hãy báo cáo ở trang bộ đề. Muốn đóng góp? Mở <Link className="font-semibold text-primary-pressed underline" href="/my-sets">Bộ đề của tôi</Link>.</p>
    <Suspense fallback={<ListSkeleton rows={4} label="Đang tải…" />}><Content /></Suspense>
  </Shell>;
}
