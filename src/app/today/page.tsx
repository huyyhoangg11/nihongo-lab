import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { LoadError, Progress, cardClass } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { rpcJson, type TodaySummary } from "@/lib/study/data";
import { GoalForm } from "./goal-form";

export const metadata: Metadata = { title: "Hôm nay" };

function TodaySkeleton() {
  return <div role="status" aria-label="Đang tải trang Hôm nay" className="space-y-4">
    <span className="sr-only">Đang tải…</span>
    <div className="skeleton h-44 rounded-[var(--radius-card)]" />
    <div className="grid gap-3 sm:grid-cols-2"><div className="skeleton h-28 rounded-[var(--radius-card)]" /><div className="skeleton h-28 rounded-[var(--radius-card)]" /></div>
  </div>;
}

function Task({ href, title, count, unit, empty }: { href: string; title: string; count: number; unit: string; empty: string }) {
  const body = <>
    <span className="block text-detail text-text-muted">{title}</span>
    <span className="mt-1 block text-title font-semibold tabular-nums">{count} <span className="text-detail font-normal text-text-muted">{unit}</span></span>
    <span className="mt-2 block text-detail font-semibold text-primary-pressed">{count > 0 ? "Ôn ngay ›" : empty}</span>
  </>;
  return count > 0
    ? <Link href={href} className={`${cardClass} block p-5 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2`}>{body}</Link>
    : <div className={`${cardClass} p-5`}>{body}</div>;
}

async function Today() {
  const { client } = await requireUser();
  let s: TodaySummary;
  try {
    s = await rpcJson<TodaySummary>(client, "today_summary");
  } catch {
    return <LoadError href="/today" title="Chưa tải được trang Hôm nay" />;
  }
  const reached = s.done_today >= s.goal;
  const nothingYet = s.learned_total === 0 && s.due_cards === 0 && s.open_mistakes === 0;
  return <div className="space-y-5">
    <section aria-labelledby="goal-heading" className={`${cardClass} p-5 sm:p-7`}>
      <p className="text-detail text-text-muted">Xin chào, {s.display_name}</p>
      <h2 id="goal-heading" className="mt-1 text-title font-semibold">{reached ? "Bạn đã đạt mục tiêu hôm nay 🎉" : "Mục tiêu hôm nay"}</h2>
      <p className="mt-3 flex items-baseline justify-between"><span className="text-large-title font-bold tabular-nums">{Math.min(s.done_today, 9999)}<span className="text-heading font-normal text-text-muted"> / {s.goal} mục</span></span>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-detail font-semibold" title="Số ngày liên tiếp có ôn tập hoặc nộp bài">{s.streak > 0 ? `🔥 ${s.streak} ngày liên tiếp` : "Chưa có chuỗi ngày"}</span></p>
      <div className="mt-3"><Progress value={s.done_today} max={s.goal} label={`Đã ôn ${s.done_today} trên mục tiêu ${s.goal} mục`} /></div>
      <p className="mt-3 text-detail text-text-muted">{s.studied_today ? "Mục được tính khi bạn chọn Tốt/Dễ ở thẻ hoặc trả lời đúng câu trong sổ lỗi sai." : s.streak > 0 ? "Hôm nay chưa học: ôn một thẻ để giữ chuỗi ngày." : "Ôn một thẻ để bắt đầu chuỗi ngày."}</p>
    </section>

    {nothingYet && <section role="status" className={`${cardClass} p-5 sm:p-7`}>
      <h2 className="text-heading font-semibold">Bắt đầu từ đâu?</h2>
      <p className="mt-2 text-text-muted">Chọn một bài từ vựng và thêm vào hàng ôn; thẻ đến hạn sẽ hiện ở đây mỗi ngày.</p>
      <Link className="button mt-4" href="/study">Chọn bài để học</Link>
    </section>}

    <section aria-label="Việc cần làm" className="grid gap-3 sm:grid-cols-2">
      <Task href="/review" title="Thẻ từ vựng cần ôn" count={s.due_cards} unit="thẻ" empty="Chưa có thẻ đến hạn" />
      <Task href="/mistakes" title="Câu sai cần ôn" count={s.due_mistakes} unit="câu" empty={s.open_mistakes ? "Chưa đến hạn ôn" : "Sổ lỗi sai đang trống"} />
    </section>

    <section aria-label="Tổng quan" className="grid grid-cols-2 gap-3 sm:max-w-md">
      <div className="rounded-[var(--radius-control)] border border-border bg-surface p-4"><p className="text-detail text-text-muted">Từ đã học</p><p className="mt-1 text-title font-semibold tabular-nums">{s.learned_total}</p></div>
      <div className="rounded-[var(--radius-control)] border border-border bg-surface p-4"><p className="text-detail text-text-muted">Câu sai đang theo dõi</p><p className="mt-1 text-title font-semibold tabular-nums">{s.open_mistakes}</p></div>
    </section>

    <p className="text-detail text-text-muted">Muốn xem bức tranh lớn hơn? <Link className="font-semibold text-primary-pressed underline" href="/progress">Xem tiến độ theo cấp độ và chủ đề</Link>.</p>

    <section aria-labelledby="goal-setting" className={`${cardClass} p-5`}>
      <h2 id="goal-setting" className="mb-3 text-heading font-semibold">Điều chỉnh mục tiêu</h2>
      <GoalForm goal={s.goal} />
    </section>
  </div>;
}

export default function TodayPage() {
  return <Shell title="Hôm nay"><Suspense fallback={<TodaySkeleton />}><Today /></Suspense></Shell>;
}
