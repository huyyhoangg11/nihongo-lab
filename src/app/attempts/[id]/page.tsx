import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/practice/user";
import type { Attempt } from "@/lib/practice/types";
import { Quiz } from "./quiz";
async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { client } = await requireUser();
  const { id } = await params;
  const { data, error } = await client.rpc("get_attempt", { p_attempt: id });
  if (error || !data) return <p role="alert">Không đọc được lượt làm này. Kiểm tra kết nối và tài khoản sở hữu lượt làm.</p>;
  const attempt = data as Attempt;
  return <><h2 className="text-xl font-semibold">{attempt.title}</h2>{attempt.status === "in_progress" ? <Quiz attempt={attempt} /> : <>
    <p className="text-2xl font-bold">Kết quả: {attempt.correct_count}/{attempt.total_count}</p>
    {attempt.questions.map((q, i) => <article key={q.id} className="space-y-3 rounded-xl border border-slate-300 p-5">
      <h3 className="font-semibold">Câu {i + 1} — {attempt.answers?.[q.id] === q.correct_option_id ? "Đúng" : "Sai / bỏ trống"}</h3>
      <p lang="ja" className="whitespace-pre-line">{q.prompt}</p>
      <p>Bạn chọn: <span lang="ja">{q.options.find(o => o.id === attempt.answers?.[q.id])?.content ?? "Bỏ trống"}</span></p>
      <p>Đáp án: <span lang="ja">{q.options.find(o => o.id === q.correct_option_id)?.content}</span></p><p>{q.explanation}</p>
    </article>)}
  </>}</>;
}
export default function AttemptPage({ params }: { params: Promise<{ id: string }> }) {
  return <Shell title="Luyện tập"><Suspense fallback={<p role="status">Đang tải lượt làm…</p>}><Content params={params} /></Suspense></Shell>;
}
