import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DraftEditor, type EditableQuestion } from "@/components/draft-editor";
import { Shell } from "@/components/shell";
import { ListSkeleton, LoadError } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { UUID, rpcJson } from "@/lib/study/data";

export const metadata: Metadata = { title: "Bản nháp câu hỏi" };
type Draft = { id: string; level: string; topic: string; source: string; questions: EditableQuestion[] };

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { client } = await requireUser();
  let draft: Draft | null;
  try { draft = await rpcJson<Draft | null>(client, "get_ai_draft", { p_id: id }); } catch { return <LoadError href={`/drafts/${id}`} title="Chưa tải được bản nháp" />; }
  if (!draft) notFound();
  return <>
    <p className="-mt-2 text-text-muted">{draft.source === "ocr" ? "Đọc từ ảnh" : "Do AI soạn"} · {draft.level}. Kiểm tra từng câu, sửa nếu cần rồi lưu thành bộ đề riêng.</p>
    <DraftEditor id={draft.id} initialTopic={draft.topic} level={draft.level} source={draft.source} initialQuestions={draft.questions} />
  </>;
}

export default function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  return <Shell title="Bản nháp câu hỏi"><Suspense fallback={<ListSkeleton rows={3} label="Đang tải bản nháp…" />}><Editor params={params} /></Suspense></Shell>;
}
