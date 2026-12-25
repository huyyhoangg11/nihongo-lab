import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, Progress, cardClass } from "@/components/study-ui";
import { requireUser } from "@/lib/practice/user";
import { KIND_LABEL, rpcJson, type ProgressCell, type ProgressOverview } from "@/lib/study/data";

export const metadata: Metadata = { title: "Tiến độ" };

const SKILL_LABEL: Record<string, string> = { grammar: "Ngữ pháp", vocabulary: "Từ vựng", kanji: "Kanji", reading: "Đọc hiểu" };
const percent = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function Level({ title, level, cells }: { title: string; level: string; cells: ProgressCell[] }) {
  const shown = cells.filter((c) => c.total > 0);
  return <li className={`${cardClass} p-5`}>
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="text-heading font-semibold">{title}</h3>
      <Link className="text-detail font-semibold text-primary-pressed underline" href={`/study/${level}`}>Mở bài học</Link>
    </div>
    {shown.length === 0 ? <p className="mt-2 text-detail text-text-muted">Nội dung cấp này đang được chuẩn bị.</p> :
      <ul aria-label={`Tiến độ ${level} theo chủ đề`} className="mt-3 space-y-4">
        {shown.map((c) => <li key={c.kind}>
          <p className="flex items-baseline justify-between text-detail"><span className="font-semibold">{KIND_LABEL[c.kind].name}</span>
            <span className="tabular-nums text-text-muted">{c.learned}/{c.total} {KIND_LABEL[c.kind].unit} · {percent(c.learned, c.total)}%</span></p>
          <div className="mt-1.5"><Progress value={c.learned} max={c.total} label={`${level} ${KIND_LABEL[c.kind].name}: đã học ${c.learned}/${c.total}`} /></div>
          <p className="mt-1 text-caption text-text-muted">{c.enrolled} trong hàng ôn · {c.mastered} đã thuộc sâu (hộp ≥4)</p>
        </li>)}
      </ul>}
  </li>;
}

async function ProgressView() {
  const { client } = await requireUser();
  let data: ProgressOverview;
  try {
    data = await rpcJson<ProgressOverview>(client, "progress_overview");
  } catch {
    return <LoadError href="/progress" title="Chưa tải được tiến độ" />;
  }
  const levels = [...new Set(data.levels.map((c) => c.level))].map((level) => ({ level, title: data.levels.find((c) => c.level === level)!.title, cells: data.levels.filter((c) => c.level === level) }));
  const totalLearned = data.levels.reduce((n, c) => n + c.learned, 0);
  return <div className="space-y-6">
    {totalLearned === 0 && data.skills.length === 0 && <Empty title="Chưa có tiến độ" action={<Link className="button" href="/study">Chọn bài để học</Link>}>Thêm một bài vào hàng ôn và ôn thẻ đầu tiên để thấy tiến độ ở đây.</Empty>}
    <section aria-labelledby="by-level"><h2 id="by-level" className="mb-3 text-heading font-semibold">Theo cấp độ</h2>
      <ul aria-label="Tiến độ theo cấp độ" className="space-y-3">{levels.map((l) => <Level key={l.level} {...l} />)}</ul>
    </section>
    <section aria-labelledby="by-skill" className={`${cardClass} p-5`}>
      <h2 id="by-skill" className="text-heading font-semibold">Luyện đề theo chủ đề</h2>
      {data.skills.length === 0 ? <p className="mt-2 text-detail text-text-muted">Nộp một bài luyện tập để xem độ chính xác theo chủ đề.</p> :
        <ul aria-label="Độ chính xác theo chủ đề" className="mt-3 space-y-4">
          {data.skills.map((s) => <li key={s.skill}>
            <p className="flex items-baseline justify-between text-detail"><span className="font-semibold">{SKILL_LABEL[s.skill] ?? s.skill}</span>
              <span className="tabular-nums text-text-muted">{s.correct}/{s.answered} câu đúng · {percent(s.correct, s.answered)}%</span></p>
            <div className="mt-1.5"><Progress value={s.correct} max={s.answered} label={`${SKILL_LABEL[s.skill] ?? s.skill}: ${s.correct}/${s.answered} câu đúng`} /></div>
          </li>)}
        </ul>}
      <p className="mt-3 text-caption text-text-muted">Tính trên các câu bạn đã trả lời ở lượt đã nộp (không tính câu bỏ trống).</p>
    </section>
  </div>;
}

export default function ProgressPage() {
  return <Shell title="Tiến độ"><Suspense fallback={<ListSkeleton rows={4} label="Đang tải tiến độ…" />}><ProgressView /></Suspense></Shell>;
}
