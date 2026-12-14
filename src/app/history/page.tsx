import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { requireUser } from "@/lib/practice/user";
import { signOut } from "@/app/login/actions";

export const metadata: Metadata = { title: "Lịch sử" };

async function History() {
  const { client, user } = await requireUser();
  const [{ data: profile }, { data, error }] = await Promise.all([
    client.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    client.from("attempts").select("id,status,started_at,correct_count,total_count").order("started_at", { ascending: false }).limit(50),
  ]);
  const completed = data?.filter(attempt => attempt.status === "submitted").length ?? 0;

  return <div className="space-y-6">
    <section className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-7">
      <div>
        <p className="text-sm text-text-muted">Xin chào, {profile?.display_name ?? "bạn"}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Hành trình học tập</h2>
        <p className="mt-2 text-text-muted">Xem lại kết quả hoặc tiếp tục lượt đang làm.</p>
      </div>
      <form action={signOut}><button className="button min-h-11 w-full sm:w-auto">Đăng xuất</button></form>
    </section>

    {error ? <section className="rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-card" role="alert">
      <p className="font-medium">Chưa tải được lịch sử</p><p className="mt-1 text-sm text-text-muted">Kiểm tra kết nối rồi thử lại.</p>
      <Link className="button mt-4 inline-flex min-h-11 items-center" href="/history">Thử tải lại</Link>
    </section> : !data?.length ? <section className="rounded-[var(--radius-card)] border border-border bg-surface px-6 py-12 text-center shadow-card">
      <span aria-hidden="true" className="mx-auto grid size-14 place-items-center rounded-full bg-surface-2 text-2xl">本</span>
      <h2 className="mt-4 text-xl font-semibold">Bắt đầu hành trình của bạn</h2>
      <p className="mx-auto mt-2 max-w-md text-text-muted">Các lượt làm bài và kết quả sẽ xuất hiện ở đây để bạn tiện xem lại.</p>
      <Link className="button mt-5 inline-flex min-h-11 items-center" href="/">Khám phá bộ bài</Link>
    </section> : <>
      <section aria-label="Tổng quan lịch sử" className="grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="rounded-[var(--radius-control)] border border-border bg-surface p-4"><p className="text-sm text-text-muted">Lượt gần đây</p><p className="mt-1 text-2xl font-semibold">{data.length}<span className="ml-1 text-sm font-normal text-text-muted">/ 50</span></p></div>
        <div className="rounded-[var(--radius-control)] border border-border bg-surface p-4"><p className="text-sm text-text-muted">Đã hoàn thành</p><p className="mt-1 text-2xl font-semibold">{completed}</p></div>
      </section>
      <section aria-label="Các lượt làm gần đây">
        <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Gần đây</h2><p className="mt-1 text-sm text-text-muted">Tối đa 50 lượt mới nhất</p></div></div>
        <ul className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
          {data.map((attempt, index) => {
            const submitted = attempt.status === "submitted";
            return <li key={attempt.id} className={index ? "border-t border-border" : ""}>
              <Link className="group flex min-h-[76px] items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2 sm:px-5" href={`/attempts/${attempt.id}`}>
                <span className="min-w-0"><span className="flex flex-wrap items-center gap-2 font-medium">{submitted ? "Xem kết quả" : "Tiếp tục làm bài"}<span className={`rounded-full px-2.5 py-1 text-xs ${submitted ? "bg-surface-2 text-text" : "bg-primary-tint text-primary-pressed"}`}>{submitted ? "Đã nộp" : "Đang làm"}</span></span>
                  <span className="mt-1 block text-sm text-text-muted">{new Date(attempt.started_at).toLocaleString("vi-VN", { timeZone: "Asia/Bangkok" })}</span></span>
                <span className="flex shrink-0 items-center gap-3"><span className="font-semibold tabular-nums">{submitted ? `${attempt.correct_count}/${attempt.total_count}` : "—"}</span><span aria-hidden="true" className="text-xl text-text-muted transition-transform group-hover:translate-x-0.5">›</span></span>
              </Link>
            </li>;
          })}
        </ul>
      </section>
    </>}
  </div>;
}

function HistorySkeleton() {
  return <div role="status" aria-label="Đang tải lịch sử" className="space-y-5">
    <span className="sr-only">Đang tải lịch sử…</span>
    <div className="skeleton h-36 rounded-[var(--radius-card)]" />
    <div className="grid grid-cols-2 gap-3"><div className="skeleton h-20 rounded-[var(--radius-control)]" /><div className="skeleton h-20 rounded-[var(--radius-control)]" /></div>
    <div className="skeleton h-72 rounded-[var(--radius-card)]" />
  </div>;
}

export default function HistoryPage() {
  return <Shell title="Lịch sử của tôi"><Suspense fallback={<HistorySkeleton />}><History /></Suspense></Shell>;
}
