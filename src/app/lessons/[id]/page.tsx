import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { StartForm } from "@/components/start-form";
import { ListSkeleton, LoadError, Progress, cardClass } from "@/components/study-ui";
import { JaWord } from "@/components/ja-word";
import { SpeakButton } from "@/components/speak-button";
import { NoteForm } from "@/components/note-form";
import { KIND_LABEL, UUID, rpcJson, studyClient, type GrammarContent, type KanjiContent, type LessonDetail, type LessonItem } from "@/lib/study/data";
import { EnrollForm } from "../enroll-form";

export const metadata: Metadata = { title: "Bài học" };
type Params = Promise<{ id: string }>;
type Search = Promise<Record<string, string | string[] | undefined>>;

async function Lesson({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const rawAdded = (await searchParams).added;
  const added = typeof rawAdded === "string" && /^\d{1,4}$/.test(rawAdded) ? Number(rawAdded) : null;
  let lesson: LessonDetail | null, signedIn: boolean;
  try {
    const { client, user } = await studyClient();
    signedIn = !!user;
    lesson = await rpcJson<LessonDetail | null>(client, "get_lesson", { p_lesson: id });
  } catch {
    return <LoadError href={`/lessons/${id}`} title="Chưa tải được bài học" />;
  }
  if (!lesson) notFound();

  const total = lesson.items.length;
  const learned = lesson.items.filter((i) => i.learned).length;
  const enrolled = lesson.items.filter((i) => i.enrolled).length;
  const finished = total > 0 && learned === total;
  const kind = KIND_LABEL[lesson.kind ?? "vocab"];

  return <>
    <p className="-mt-2"><Link className="font-semibold text-primary-pressed underline" href={`/study/${lesson.level}`}>‹ Bài học {lesson.level}</Link></p>
    <section className={`${cardClass} p-5 sm:p-7`}>
      <p className="text-detail font-semibold text-primary-pressed">JLPT {lesson.level}</p>
      <h2 className="mt-1 break-words text-title font-semibold">{lesson.title}</h2>
      {lesson.description && <p className="mt-2 text-text-muted">{lesson.description}</p>}

      {lesson.practice_set_id && <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-detail text-text-muted">{lesson.question_count} câu trắc nghiệm · xem điểm và lời giải sau khi nộp.</p>
        <StartForm id={lesson.practice_set_id} />
      </div>}

      {total > 0 && <div className="mt-5 space-y-4">
        <div>
          <p className="flex items-baseline justify-between text-detail"><span className="font-semibold">{finished ? "✓ Đã học xong bài này" : "Tiến độ bài"}</span><span className="tabular-nums text-text-muted">{learned}/{total} {kind.unit}</span></p>
          <div className="mt-2"><Progress value={learned} max={total} label={`Đã học ${learned}/${total} ${kind.unit}`} /></div>
        </div>
        {added !== null && <p role="status" className="notice text-detail">{added > 0 ? `Đã thêm ${added} thẻ vào hàng ôn. ` : "Bài này đã có trong hàng ôn. "}<Link className="font-semibold text-primary-pressed underline" href="/review">Ôn ngay</Link></p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          {!signedIn ? <Link className="button" href="/login">Đăng nhập để học bài này</Link>
            : enrolled < total ? <EnrollForm id={lesson.id} label={enrolled ? "Thêm các từ còn lại vào hàng ôn" : "Thêm bài vào hàng ôn"} />
            : <Link className="button" href="/review">Ôn thẻ đến hạn</Link>}
        </div>
      </div>}
    </section>

    {total > 0 && <section aria-labelledby="checklist">
      <h2 id="checklist" className="mb-3 text-heading font-semibold">{kind.list}</h2>
      <ul aria-label={`Checklist ${kind.name.toLowerCase()}`} className={`${cardClass} divide-y divide-border overflow-hidden`}>
        {lesson.items.map((item) => <li key={item.id} className="px-5 py-4">
          <div className="flex items-start gap-4">
            <span aria-hidden="true" className={`mt-1 grid size-6 shrink-0 place-items-center rounded-full text-sm ${item.learned ? "result-correct" : "border border-border text-text-muted"}`}>{item.learned ? "✓" : ""}</span>
            <ItemBody item={item} />
            <span className="sr-only">{item.learned ? "Đã học" : item.enrolled ? "Đang trong hàng ôn" : "Chưa học"}</span>
            {item.enrolled && !item.learned && <span className="shrink-0 rounded-full bg-primary-tint px-2.5 py-1 text-caption font-semibold text-primary-pressed" aria-hidden="true">Trong hàng ôn</span>}
          </div>
          {signedIn && <div className="pl-10"><NoteForm itemId={item.id} note={item.note} /></div>}
        </li>)}
      </ul>
      <p className="mt-3 text-caption text-text-muted">Nguồn: {lesson.source} · Giấy phép: {lesson.license}.{lesson.kind === "grammar" ? "" : " Nghĩa tiếng Anh theo nguồn."}{!signedIn && " Đăng nhập để thêm ghi chú riêng cho từng mục."}</p>
    </section>}
  </>;
}

function ItemBody({ item }: { item: LessonItem }) {
  if (item.kind === "kanji") {
    const k = item.content as KanjiContent;
    return <span className="min-w-0 flex-1">
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Link lang="ja" className="font-ja text-title font-semibold text-primary-pressed underline-offset-4 hover:underline" href={`/kanji/${encodeURIComponent(item.term)}`} aria-label={`${item.term}: xem chi tiết và thứ tự nét`}>{item.term}</Link>
        {k.strokes && <span className="text-caption text-text-muted">{k.strokes} nét</span>}
      </span>
      {item.reading && <span lang="ja" className="mt-1 block break-words font-ja text-detail">{item.reading}</span>}
      <span className="mt-1 block break-words text-detail text-text-muted">{item.meaning}</span>
    </span>;
  }
  if (item.kind === "grammar") {
    const g = item.content as GrammarContent;
    return <span className="min-w-0 flex-1">
      <span lang="ja" className="block break-words font-ja text-heading font-semibold">{item.term}</span>
      <span className="mt-1 block break-words text-detail text-text-muted">{item.meaning}</span>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-detail font-semibold text-primary-pressed">Cách dùng và ví dụ</summary>
        <div className="space-y-3 pb-1">
          {g.connection && <p className="text-detail"><span className="font-semibold">Cấu tạo: </span><span lang="ja" className="font-ja">{g.connection}</span></p>}
          {g.notes && <p className="text-detail text-text-muted">{g.notes}</p>}
          {g.examples?.length ? <ul aria-label="Ví dụ" className="space-y-3">
            {g.examples.map((e, i) => <li key={i} className="rounded-control border border-border bg-surface-2/60 px-3 py-2">
              <span className="flex items-start justify-between gap-2"><span lang="ja" className="block min-w-0 break-words font-ja text-body">{e.ja}</span><SpeakButton text={e.ja} label="Nghe câu ví dụ" /></span>
              {e.reading && <span lang="ja" className="furigana-line block break-words font-ja text-detail text-text-muted">{e.reading}</span>}
              <span className="mt-1 block break-words text-detail text-text-muted">{e.vi}</span>
            </li>)}
          </ul> : null}
        </div>
      </details>
    </span>;
  }
  return <span className="min-w-0 flex-1">
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <JaWord term={item.term} reading={item.reading} className="break-words text-heading font-semibold" />
      {item.kind === "vocab" && <SpeakButton text={item.reading || item.term} label={`Nghe phát âm ${item.term}`} />}
    </span>
    <span className="mt-1 block break-words text-detail text-text-muted">{item.meaning}</span>
  </span>;
}

export default function LessonPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return <Shell title="Bài học"><Suspense fallback={<ListSkeleton rows={6} label="Đang tải bài học…" />}><Lesson params={params} searchParams={searchParams} /></Suspense></Shell>;
}
