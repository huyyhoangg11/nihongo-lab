"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cardClass } from "@/components/study-ui";

const start = (d: string) => { const m = d.match(/^M\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/); return m ? { x: Number(m[1]), y: Number(m[2]) } : null; };
const subscribeMotion = (cb: () => void) => { const q = matchMedia("(prefers-reduced-motion: reduce)"); q.addEventListener("change", cb); return () => q.removeEventListener("change", cb); };
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function Strokes({ paths, upTo, ghost = false, mark = true }: { paths: string[]; upTo: number; ghost?: boolean; mark?: boolean }) {
  const dot = mark && upTo > 0 ? start(paths[upTo - 1]) : null;
  return <svg viewBox="0 0 109 109" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-full">
    {ghost && paths.map((d, i) => <path key={`g${i}`} d={d} stroke="var(--border)" strokeWidth="3" />)}
    {paths.slice(0, upTo).map((d, i) => <path key={i} d={d} stroke={i === upTo - 1 ? "var(--primary)" : "var(--text)"} strokeWidth="3.4" />)}
    {dot && <circle cx={dot.x} cy={dot.y} r="3.6" fill="var(--primary)" stroke="none" />}
  </svg>;
}

// Xem từng nét theo thứ tự viết (dữ liệu KanjiVG). Phát tự động tắt khi người dùng chọn giảm chuyển động.
export function StrokeViewer({ character, paths }: { character: string; paths: string[] }) {
  const n = paths.length;
  const [step, setStep] = useState(n);
  const [playing, setPlaying] = useState(false);
  const reduced = useSyncExternalStore(subscribeMotion, reducedMotion, () => false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setStep((s) => { if (s >= n) { setPlaying(false); return s; } return s + 1; }), 650);
    return () => clearInterval(id);
  }, [playing, n]);

  if (!n) return <p className={`${cardClass} p-5 text-text-muted`}>Chưa có dữ liệu nét viết cho chữ này.</p>;
  const play = () => { setStep(0); setPlaying(true); };
  const go = (to: number) => { setPlaying(false); setStep(Math.min(Math.max(to, 0), n)); };
  return <div className="space-y-4">
    <div className={`${cardClass} mx-auto w-full max-w-xs p-4`}>
      <div role="img" aria-label={`Chữ ${character}: hiển thị ${step}/${n} nét`} className="aspect-square w-full rounded-control border border-dashed border-border bg-surface-2/50">
        <Strokes paths={paths} upTo={step} ghost />
      </div>
      <p role="status" className="mt-3 text-center text-detail font-semibold tabular-nums">Nét {step}/{n}</p>
    </div>
    <div role="group" aria-label="Điều khiển thứ tự nét" className="flex flex-wrap justify-center gap-2">
      <button type="button" className="button quiz-cancel" onClick={() => go(step - 1)} disabled={step <= 0}>‹ Nét trước</button>
      <button type="button" className="button quiz-cancel" onClick={() => go(step + 1)} disabled={step >= n}>Nét sau ›</button>
      {!reduced && <button type="button" className="button" onClick={play} disabled={playing}>{playing ? "Đang phát…" : "Phát lại"}</button>}
      <button type="button" className="button quiz-cancel" onClick={() => go(n)} disabled={step === n && !playing}>Hiện đủ</button>
    </div>
    <ol aria-label="Thứ tự các nét" className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
      {paths.map((_, i) => <li key={i} className="rounded-control border border-border bg-surface p-1">
        <div role="img" aria-label={`Sau nét ${i + 1}`} className="aspect-square"><Strokes paths={paths} upTo={i + 1} mark={false} /></div>
        <p className="text-center text-caption tabular-nums text-text-muted" aria-hidden="true">{i + 1}</p>
      </li>)}
    </ol>
  </div>;
}
