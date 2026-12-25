import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { rpcJson, type MistakeQuestion } from "@/lib/study/data";
import { MistakeSession } from "./session";

export const metadata: Metadata = { title: "Sổ lỗi sai" };

async function Mistakes() {
  const { client } = await requireUser();
  let data: { due_total: number; open_total: number; questions: MistakeQuestion[] };
  try {
    data = await rpcJson(client, "mistake_reviews", { p_limit: 10 });
  } catch {
    return <LoadError href="/mistakes" title="Chưa tải được sổ lỗi sai" />;
  }
  if (!data.questions.length) return <Empty title={data.open_total ? "Hôm nay không còn câu nào đến hạn" : "Sổ lỗi sai đang trống"}
    action={<Link className="button" href="/">Làm một bộ bài</Link>}>
    {data.open_total ? `Còn ${data.open_total} câu sẽ quay lại sau vài ngày.` : "Câu bạn chọn sai khi nộp bài sẽ tự vào đây để ôn lại."}
  </Empty>;
  return <MistakeSession questions={data.questions} dueTotal={data.due_total} />;
}

export default function MistakesPage() {
  return <Shell title="Sổ lỗi sai"><Suspense fallback={<ListSkeleton rows={3} label="Đang tải sổ lỗi sai…" />}><Mistakes /></Suspense></Shell>;
}
