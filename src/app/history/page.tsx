import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/practice/user";
import { signOut } from "@/app/login/actions";
async function History() {
  const { client, user } = await requireUser();
  const [{ data: profile }, { data, error }] = await Promise.all([
    client.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    client.from("attempts").select("id,status,started_at,correct_count,total_count").order("started_at", { ascending: false }).limit(50),
  ]);
  return <><p>Xin chào, {profile?.display_name ?? "bạn"}.</p><form action={signOut}><button className="button">Đăng xuất</button></form>
    {error ? <p role="alert">Chưa tải được lịch sử. Hãy thử lại sau.</p> : !data?.length ? <p>Bạn chưa có lượt làm nào. Chọn một bộ bài để bắt đầu.</p> : <><p>50 lượt gần nhất, bao gồm lượt đang làm.</p><ul className="space-y-3">{data.map(a => <li key={a.id} className="rounded border border-slate-300 p-4"><Link className="underline" href={`/attempts/${a.id}`}>{a.status === "submitted" ? `Xem kết quả: ${a.correct_count}/${a.total_count}` : "Tiếp tục làm bài"}</Link><p className="mt-2 text-sm">{new Date(a.started_at).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok" })}</p></li>)}</ul></>}
  </>;
}
export default function HistoryPage() { return <Shell title="Lịch sử của tôi"><Suspense fallback={<p role="status">Đang tải lịch sử…</p>}><History /></Suspense></Shell>; }
