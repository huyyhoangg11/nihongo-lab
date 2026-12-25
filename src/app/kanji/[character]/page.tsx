import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoteForm } from "@/components/note-form";
import { Shell } from "@/components/shell";
import { ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { rpcJson, studyClient, type KanjiDetail } from "@/lib/study/data";
import { StrokeViewer } from "./stroke-viewer";
import { WritingPad } from "./writing-pad";

type Params = Promise<{ character: string }>;

function decode(raw: string) {
  try { const c = decodeURIComponent(raw); return [...c].length === 1 ? c : null; } catch { return null; }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const c = decode((await params).character);
  return { title: c ? `Kanji ${c}` : "Kanji" };
}

async function Kanji({ params }: { params: Params }) {
  const character = decode((await params).character);
  if (!character) notFound();
  let k: KanjiDetail | null, signedIn: boolean;
  try {
    const { client, user } = await studyClient();
    signedIn = !!user;
    k = await rpcJson<KanjiDetail | null>(client, "get_kanji", { p_character: character });
  } catch {
    return <LoadError href={`/kanji/${encodeURIComponent(character)}`} title="Chưa tải được chữ Kanji" />;
  }
  if (!k) notFound();
  const readings = [{ label: "Âm On (音読み)", list: k.on }, { label: "Âm Kun (訓読み)", list: k.kun }];
  return <>
    <p className="-mt-2"><Link className="font-semibold text-primary-pressed underline" href={`/lessons/${k.lesson_id}`}>‹ {k.lesson_title}</Link></p>
    <section aria-labelledby="kanji-heading" className={`${cardClass} p-5 sm:p-7`}>
      <div className="flex items-start gap-5">
        <p lang="ja" aria-hidden="true" className="font-ja text-[88px] font-semibold leading-none">{k.character}</p>
        <div className="min-w-0 flex-1">
          <p className="text-detail font-semibold text-primary-pressed">JLPT {k.level}</p>
          <h2 id="kanji-heading" className="mt-1 break-words text-title font-semibold"><span lang="ja">{k.character}</span> · {k.meaning}</h2>
          <p className="mt-2 text-detail text-text-muted">{k.strokes ? `${k.strokes} nét` : ""}{k.strokes && k.grade ? " · " : ""}{k.grade ? (k.grade <= 6 ? `lớp ${k.grade} (kyōiku)` : k.grade === 8 ? "jōyō (trung học)" : "jinmeiyō") : ""}</p>
          <p className="mt-2 text-detail">{k.learned ? "✓ Đã học" : k.enrolled ? "Đang trong hàng ôn" : "Chưa thêm vào hàng ôn"} · <Link className="font-semibold text-primary-pressed underline" href={`/lessons/${k.lesson_id}`}>{k.enrolled ? "Mở bài" : "Thêm cả bài vào hàng ôn"}</Link></p>
        </div>
      </div>
      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        {readings.map((r) => <div key={r.label} className="rounded-control border border-border bg-surface-2/60 px-4 py-3">
          <dt className="text-detail text-text-muted">{r.label}</dt>
          <dd lang="ja" className="mt-1 break-words font-ja text-heading">{r.list.length ? r.list.join("、") : "—"}</dd>
        </div>)}
      </dl>
      <p className="mt-3 text-caption text-text-muted">Dấu “.” trong âm Kun ngăn phần gốc và okurigana; “-” là hậu tố/tiền tố.</p>
    </section>

    <section aria-labelledby="stroke-heading">
      <h2 id="stroke-heading" className="mb-3 text-heading font-semibold">Thứ tự nét</h2>
      <StrokeViewer character={k.character} paths={k.paths} />
    </section>

    <section aria-labelledby="pad-heading">
      <h2 id="pad-heading" className="mb-3 text-heading font-semibold">Tập viết</h2>
      <WritingPad character={k.character} strokes={k.paths.length || k.strokes || 0} />
    </section>

    <section aria-labelledby="note-heading" className={`${cardClass} p-5`}>
      <h2 id="note-heading" className="text-heading font-semibold">Ghi chú</h2>
      {signedIn ? <NoteForm itemId={k.item_id} note={k.note} open={!!k.note} />
        : <p className="mt-2 text-detail text-text-muted"><Link className="font-semibold text-primary-pressed underline" href="/login">Đăng nhập</Link> để lưu ghi chú riêng cho chữ này.</p>}
    </section>

    <p className="text-caption text-text-muted">Nguồn nghĩa và âm: {k.source} · Giấy phép: {k.license}.{k.stroke_source ? ` Nét viết: ${k.stroke_source} · ${k.stroke_license}.` : ""}</p>
  </>;
}

export default function KanjiPage({ params }: { params: Params }) {
  return <Shell title="Kanji"><Suspense fallback={<ListSkeleton rows={4} label="Đang tải chữ Kanji…" />}><Kanji params={params} /></Suspense></Shell>;
}
