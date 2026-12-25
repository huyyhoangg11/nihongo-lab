import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ReportForm } from "@/components/set-actions";
import { Shell } from "@/components/shell";
import { StartForm } from "@/components/start-form";
import { ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { UUID, rpcJson } from "@/lib/study/data";

export const metadata: Metadata = { title: "Bộ đề" };
type Info = { id: string; title: string; level: string; source: string; is_owner: boolean; public: boolean; question_count: number; reported: boolean };

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { client } = await requireUser();
  let info: Info | null;
  try { info = await rpcJson<Info | null>(client, "get_set_info", { p_set: id }); } catch { return <LoadError href={`/sets/${id}`} title="Chưa tải được bộ đề" />; }
  if (!info) notFound();
  return <div className="space-y-6">
    <section className={`${cardClass} space-y-3 p-5`}>
      <h2 className="break-words text-heading font-semibold">{info.title}</h2>
      <p className="text-detail text-text-muted">{info.level} · {info.question_count} câu · {info.source === "ocr" ? "Tạo từ ảnh đề" : "Do AI soạn"} · {info.public ? "Bộ cộng đồng đã được duyệt" : info.is_owner ? "Bộ của bạn" : "Được chia sẻ bằng link"}</p>
      <p className="text-caption text-text-muted">Nội dung do người dùng tạo, không do Nihongo Lab biên soạn và có thể có sai sót.</p>
      <StartForm id={info.id} />
    </section>
    {!info.is_owner && (info.reported ? <p role="status" className="text-detail">Bạn đã báo cáo bộ đề này.</p> : <ReportForm id={info.id} />)}
  </div>;
}

export default function SetPage({ params }: { params: Promise<{ id: string }> }) {
  return <Shell title="Bộ đề"><Suspense fallback={<ListSkeleton rows={2} label="Đang tải bộ đề…" />}><Content params={params} /></Suspense></Shell>;
}
