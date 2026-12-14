import type { Metadata } from "next";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/practice/user";
import type { Attempt } from "@/lib/practice/types";
import { Quiz } from "./quiz";
import { Results } from "./results";
export const metadata: Metadata = { title: "Luyện tập" };
async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { client } = await requireUser();
  const { id } = await params;
  const { data, error } = await client.rpc("get_attempt", { p_attempt: id });
  if (error || !data) return <div role="alert" className="space-y-4 rounded-card border border-border bg-surface p-6 shadow-card">
    <p>Không đọc được lượt làm này. Kiểm tra kết nối và tài khoản sở hữu lượt làm.</p>
    <form method="get"><button type="submit" className="button">Thử lại</button></form>
  </div>;
  const attempt = data as Attempt;
  return <><h2 className="text-xl font-semibold">{attempt.title}</h2>{attempt.status === "submitted" ? <Results attempt={attempt} /> : <Quiz attempt={attempt} />}</>;
}
export default function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  return <Shell title="Luyện tập"><Suspense fallback={
    <div role="status" aria-label="Đang tải lượt làm…" className="space-y-5">
      <p className="text-detail text-text-muted">Đang tải lượt làm…</p>
      {[0, 1, 2].map(row => <div key={row} aria-hidden="true" className="space-y-4 rounded-card border border-border bg-surface p-6">
        <div className="skeleton h-7 w-1/2 rounded-control" /><div className="skeleton h-5 w-full rounded-control" /><div className="skeleton h-5 w-3/4 rounded-control" />
      </div>)}
    </div>
  }><Content params={params} /></Suspense></Shell>;
}
