import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, Progress, cardClass } from "@/components/study-ui";
import { rpcJson, studyClient, type LevelOverview } from "@/lib/study/data";

export const metadata: Metadata = { title: "Học" };

async function Levels() {
  let levels: LevelOverview[];
  try {
    const { client } = await studyClient();
    levels = await rpcJson<LevelOverview[]>(client, "list_level_overview");
  } catch {
    return <LoadError href="/study" title="Chưa tải được danh sách cấp độ" />;
  }
  if (!levels.some((l) => l.lesson_count > 0)) return <Empty title="Nội dung đang được chuẩn bị">Chưa có bài học nào được xuất bản. Bạn hãy quay lại sau nhé.</Empty>;
  return <ul aria-label="Cấp độ JLPT" className={`${cardClass} divide-y divide-border overflow-hidden`}>
    {levels.map((l) => <li key={l.level}>
      <Link className="group flex min-h-[84px] items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2" href={`/study/${l.level}`}>
        <span className="min-w-0 flex-1">
          <span className="block text-heading font-semibold">{l.title}</span>
          <span className="mt-1 block text-detail text-text-muted">{l.lesson_count ? [`${l.lesson_count} bài`, `${l.vocab_count} từ vựng`, l.kanji_count > 0 && `${l.kanji_count} Kanji`, l.grammar_count > 0 && `${l.grammar_count} điểm ngữ pháp`].filter(Boolean).join(" · ") : "Sắp có"}</span>
          {l.learned_count > 0 && <span className="mt-2 block max-w-xs"><Progress value={l.learned_count} max={l.vocab_count + l.kanji_count + l.grammar_count} label={`${l.level}: đã học ${l.learned_count}/${l.vocab_count + l.kanji_count + l.grammar_count} mục`} /></span>}
        </span>
        <span aria-hidden="true" className="text-xl text-text-muted transition-transform group-hover:translate-x-0.5">›</span>
      </Link>
    </li>)}
  </ul>;
}

export default function StudyPage() {
  return <Shell title="Học">
    <p className="-mt-2 text-text-muted">Chọn cấp độ, mở một bài (từ vựng, Kanji hoặc ngữ pháp) rồi thêm vào hàng ôn lặp lại cách quãng.</p>
    <Suspense fallback={<ListSkeleton rows={5} label="Đang tải cấp độ…" />}><Levels /></Suspense>
    <p className="text-detail text-text-muted">Muốn tìm một từ hoặc chữ Kanji cụ thể? <Link className="font-semibold text-primary-pressed underline" href="/search">Tra cứu</Link>. Xem tổng quan học tập ở <Link className="font-semibold text-primary-pressed underline" href="/progress">Tiến độ</Link>.</p>
    <section aria-labelledby="own-sets" className={`${cardClass} space-y-2 p-5`}>
      <h2 id="own-sets" className="text-heading font-semibold">Đề của bạn và cộng đồng</h2>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-detail font-semibold text-primary-pressed">
        <li><Link className="underline" href="/ocr">Chụp đề thành bộ đề</Link></li>
        <li><Link className="underline" href="/my-sets">Bộ đề của tôi</Link></li>
        <li><Link className="underline" href="/community">Bộ đề cộng đồng</Link></li>
      </ul>
    </section>
  </Shell>;
}
