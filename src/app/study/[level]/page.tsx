import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, Progress, cardClass } from "@/components/study-ui";
import { KIND_LABEL, LEVELS, rpcJson, studyClient, type LessonRow } from "@/lib/study/data";

type Params = Promise<{ level: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { level } = await params;
  return { title: `Bài học ${level.toUpperCase()}` };
}

async function Lessons({ params }: { params: Params }) {
  const level = (await params).level.toUpperCase();
  if (!(LEVELS as readonly string[]).includes(level)) notFound();
  let lessons: LessonRow[];
  try {
    const { client } = await studyClient();
    lessons = await rpcJson<LessonRow[]>(client, "list_lessons", { p_level: level });
  } catch {
    return <LoadError href={`/study/${level}`} title="Chưa tải được danh sách bài" />;
  }
  return <>
    <Shell title={`Bài học ${level}`}>
      <p className="-mt-2 text-text-muted"><Link className="font-semibold text-primary-pressed underline" href="/study">‹ Tất cả cấp độ</Link></p>
      {lessons.length === 0 ? <Empty title={`Chưa có bài ${level}`}>Nội dung cấp này đang được chuẩn bị.</Empty> :
        <ul aria-label={`Bài học ${level}`} className={`${cardClass} divide-y divide-border overflow-hidden`}>
          {lessons.map((l) => {
            const done = l.item_count > 0 && l.learned_count >= l.item_count;
            const kind = l.kind ? KIND_LABEL[l.kind] : null;
            return <li key={l.id}>
              <Link className="group flex min-h-[76px] items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2" href={`/lessons/${l.id}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    <span className="break-words">{l.title}</span>
                    {done && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-caption text-text">✓ Đã học xong</span>}
                  </span>
                  <span className="mt-1 block text-detail text-text-muted">
                    {l.practice_set_id ? `Bộ luyện tập · ${l.question_count} câu` : `${kind?.name ?? "Bài học"} · ${l.item_count} ${kind?.unit ?? "mục"} · đã học ${l.learned_count}`}
                  </span>
                  {l.item_count > 0 && l.enrolled_count > 0 && <span className="mt-2 block max-w-xs"><Progress value={l.learned_count} max={l.item_count} label={`${l.title}: đã học ${l.learned_count}/${l.item_count}`} /></span>}
                </span>
                <span aria-hidden="true" className="text-xl text-text-muted transition-transform group-hover:translate-x-0.5">›</span>
              </Link>
            </li>;
          })}
        </ul>}
    </Shell>
  </>;
}

export default function LevelPage({ params }: { params: Params }) {
  return <Suspense fallback={<Shell title="Bài học"><ListSkeleton rows={6} label="Đang tải danh sách bài…" /></Shell>}><Lessons params={params} /></Suspense>;
}
