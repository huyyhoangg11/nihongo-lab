import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { rpcJson, type DueCard } from "@/lib/study/data";
import { ReviewSession } from "./session";

export const metadata: Metadata = { title: "Ôn từ vựng" };

async function Review() {
  const { client } = await requireUser();
  let data: { due_total: number; cards: DueCard[] };
  try {
    data = await rpcJson(client, "due_cards", { p_limit: 20 });
  } catch {
    return <LoadError href="/review" title="Chưa tải được thẻ ôn" />;
  }
  if (!data.cards.length) return <Empty title="Chưa có thẻ nào đến hạn" action={<div className="flex flex-col justify-center gap-3 sm:flex-row"><Link className="button" href="/study">Học bài mới</Link><Link className="button quiz-cancel" href="/today">Về trang Hôm nay</Link></div>}>
    Thêm một bài từ vựng vào hàng ôn, hoặc quay lại khi có thẻ đến hạn.
  </Empty>;
  return <ReviewSession cards={data.cards} dueTotal={data.due_total} />;
}

export default function ReviewPage() {
  return <Shell title="Ôn từ vựng"><Suspense fallback={<ListSkeleton rows={3} label="Đang tải thẻ ôn…" />}><Review /></Suspense></Shell>;
}
