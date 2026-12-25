"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Progress, cardClass } from "@/components/study-ui";
import type { DueCard } from "@/lib/study/data";
import { rateCard } from "./actions";

const RATINGS = [
  { key: "1", rating: "again", label: "Lại", hint: "Chưa nhớ" },
  { key: "2", rating: "good", label: "Tốt", hint: "Nhớ được" },
  { key: "3", rating: "easy", label: "Dễ", hint: "Rất chắc" },
] as const;

export function ReviewSession({ cards, dueTotal }: { cards: DueCard[]; dueTotal: number }) {
  const [queue, setQueue] = useState(cards);
  const [revealed, setRevealed] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const revealRef = useRef<HTMLButtonElement>(null);
  const card = queue[0];

  function rate(rating: string) {
    if (!card || pending || !revealed) return;
    setError("");
    start(async () => {
      const result = await rateCard(card.item_id, rating);
      if (!result.ok) return setError(result.error);
      setQueue((q) => rating === "again" ? [...q.slice(1), q[0]] : q.slice(1));
      if (rating !== "again") setReviewed((n) => n + 1);
      setRevealed(false);
    });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !card) return;
      if (!revealed && e.key === " " && document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); setRevealed(true); return; }
      const hit = revealed && RATINGS.find((r) => r.key === e.key);
      if (hit) rate(hit.rating);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => { if (!revealed) revealRef.current?.focus(); }, [revealed, card]);

  if (!card) {
    return <section role="status" className={`${cardClass} px-6 py-10 text-center`}>
      <p aria-hidden="true" className="text-3xl">🎉</p>
      <h2 className="mt-3 text-heading font-semibold">Xong lượt ôn!</h2>
      <p className="mt-2 text-text-muted">Bạn đã ôn {reviewed} thẻ{dueTotal > cards.length ? `. Còn ${dueTotal - cards.length} thẻ đến hạn nữa.` : "."}</p>
      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
        {dueTotal > cards.length && <Link className="button" href="/review" prefetch={false}>Ôn tiếp</Link>}
        <Link className={`button ${dueTotal > cards.length ? "quiz-cancel" : ""}`} href="/today">Về trang Hôm nay</Link>
      </div>
    </section>;
  }

  const position = reviewed + 1;
  return <section aria-label="Thẻ ôn tập" className="space-y-4">
    <div>
      <p className="mb-2 flex justify-between text-detail text-text-muted"><span>Thẻ {Math.min(position, cards.length)}/{cards.length}</span><span>Còn {queue.length} thẻ trong lượt</span></p>
      <Progress value={reviewed} max={cards.length} label={`Đã ôn ${reviewed}/${cards.length} thẻ`} />
    </div>
    <article className={`${cardClass} px-6 py-10 text-center sm:py-14`} aria-live="polite">
      <p className="break-words text-[44px] font-semibold leading-tight">
        <span lang="ja" className="font-ja">{card.term}</span>
      </p>
      <p className="mt-1 text-caption text-text-muted">{card.kind === "kanji" ? "Kanji" : card.kind === "grammar" ? "Ngữ pháp" : "Từ vựng"}</p>
      {revealed ? <div className="mt-6 space-y-2">
        {card.reading && <p lang="ja" className="break-words font-ja text-heading text-text-muted">{card.reading}</p>}
        <p className="break-words text-body">{card.meaning}</p>
        {card.note && <p className="mx-auto max-w-md whitespace-pre-line break-words rounded-control border border-border bg-surface-2 px-3 py-2 text-left text-detail"><span className="font-semibold">Ghi chú: </span>{card.note}</p>}
      </div> : <p className="mt-6 text-text-muted">{card.kind === "grammar" ? "Nhớ ý nghĩa và cách dùng rồi bấm “Hiện đáp án”." : "Nhớ nghĩa và cách đọc rồi bấm “Hiện đáp án”."}</p>}
    </article>
    {error && <p role="alert" className="notice text-detail">{error}</p>}
    {!revealed ? <button ref={revealRef} type="button" className="button w-full" onClick={() => setRevealed(true)}>Hiện đáp án <span aria-hidden="true" className="ml-2 hidden text-detail sm:inline">(Space)</span></button>
      : <div role="group" aria-label="Bạn nhớ thẻ này thế nào?" className="grid grid-cols-3 gap-3">
        {RATINGS.map((r) => <button key={r.rating} type="button" disabled={pending} onClick={() => rate(r.rating)}
          className={`button flex-col gap-0.5 ${r.rating === "again" ? "quiz-cancel" : ""}`}>
          <span>{r.label}<span className="sr-only"> — {r.hint}</span></span><span aria-hidden="true" className="hidden text-caption font-normal sm:block">{r.hint} · {r.key}</span>
        </button>)}
      </div>}
  </section>;
}
