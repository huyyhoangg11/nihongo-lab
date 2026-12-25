"use client";

import { useEffect, useRef, useState } from "react";
import type { Attempt, Question } from "@/lib/practice/types";
import { AskAi } from "./ask-ai";

function Score({ value }: { value: number | null }) {
  const number = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (value === null) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      if (number.current) number.current.textContent = String(value);
    };
    if (!motion.matches && value > 0) {
      const start = performance.now();
      const animate = (now: number) => {
        const progress = Math.min((now - start) / 450, 1);
        if (number.current) number.current.textContent = String(Math.round(value * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }
    motion.addEventListener("change", finish);
    return () => { cancelAnimationFrame(frame); motion.removeEventListener("change", finish); };
  }, [value]);
  return <span ref={number}>{value ?? "—"}</span>;
}

function verdict(question: Question, answer: string | null | undefined) {
  return !answer ? "Bỏ trống" : answer === question.correct_option_id ? "Đúng" : "Sai";
}

function Verdict({ value }: { value: string }) {
  return <span className="inline-flex items-center gap-2 text-detail font-semibold">
    <span aria-hidden="true" className={`result-mark ${value === "Đúng" ? "result-correct" : "result-incorrect"}`}>{value === "Đúng" ? "✓" : "×"}</span>
    {value}
  </span>;
}

export function Results({ attempt }: { attempt: Attempt }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const explanation = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const active = activeIndex === null ? null : attempt.questions[activeIndex];
  const chosen = active ? attempt.answers?.[active.id] : null;
  const correctOption = active?.options.find(option => option.id === active.correct_option_id);

  useEffect(() => {
    const dialog = explanation.current;
    if (activeIndex !== null && dialog) {
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
    }
  }, [activeIndex]);

  return <div className="space-y-6">
    <section aria-label="Tổng kết lượt làm" className="rounded-card border border-border bg-surface p-6 shadow-card">
      <p className="text-detail font-semibold text-text-muted">Đã nộp bài</p>
      <h2 className="mt-2 text-large-title font-bold" aria-label={`Kết quả: ${attempt.correct_count ?? "—"}/${attempt.total_count ?? "—"}`}>
        <span aria-hidden="true">Kết quả: <Score value={attempt.correct_count} />/{attempt.total_count ?? "—"}</span>
      </h2>
      <p className="mt-3 text-detail text-text-muted">Số câu đúng trên tổng số câu. Câu bỏ trống được tính sai.</p>
      <p className="mt-2 text-detail">Mở lời giải từng câu để ôn lại kiến thức.</p>
    </section>
    <section aria-labelledby="review-title" className="space-y-4">
      <h2 id="review-title" className="text-heading font-semibold">Xem lại bài làm</h2>
      {attempt.questions.map((question, index) => <article key={question.id} aria-labelledby={`result-${question.id}`} className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 id={`result-${question.id}`} className="font-semibold">Câu {index + 1}</h3>
          <Verdict value={verdict(question, attempt.answers?.[question.id])} />
        </div>
        <p lang="ja" className="whitespace-pre-line break-words text-lg">{question.prompt}</p>
        <p className="text-detail">Bạn chọn: <span lang={attempt.answers?.[question.id] ? "ja" : undefined}>{question.options.find(option => option.id === attempt.answers?.[question.id])?.content ?? "Bỏ trống"}</span></p>
        <button type="button" className="button quiz-cancel w-full gap-3 sm:w-auto" aria-label={`Xem lời giải câu ${index + 1}`} aria-haspopup="dialog"
          onClick={(event) => { trigger.current = event.currentTarget; setActiveIndex(index); }}>
          Xem lời giải <span aria-hidden="true">›</span>
        </button>
      </article>)}
    </section>
    <dialog ref={explanation} className="result-explanation" aria-labelledby="explanation-title"
      onClose={() => { setActiveIndex(null); trigger.current?.focus(); }}
      onKeyDown={(event) => {
        if (event.key === "Tab") {
          // Giữ focus trong hộp thoại: xoay vòng giữa các nút còn dùng được.
          const items = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
          if (items.length === 0) return;
          const at = items.indexOf(document.activeElement as HTMLButtonElement);
          const next = event.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : (at === items.length - 1 ? 0 : at + 1);
          event.preventDefault();
          items[next].focus();
        }
      }}>
      <header className="result-explanation-header">
        <h2 id="explanation-title" className="text-heading font-bold">Lời giải câu {activeIndex === null ? "" : activeIndex + 1}</h2>
        <button type="button" autoFocus className="button quiz-cancel" aria-label="Đóng lời giải" onClick={() => explanation.current?.close()}>Đóng</button>
      </header>
      {active && <div className="result-explanation-body space-y-5">
        <Verdict value={verdict(active, chosen)} />
        <p lang="ja" className="whitespace-pre-line break-words text-lg">{active.prompt}</p>
        <div className="space-y-3 rounded-control bg-surface-2 p-4">
          <p>Bạn chọn: <span lang={chosen ? "ja" : undefined}>{active.options.find(option => option.id === chosen)?.content ?? "Bỏ trống"}</span></p>
          <p>Đáp án: <span lang={correctOption ? "ja" : undefined} className="font-semibold">{correctOption?.content ?? "Chưa có đáp án"}</span></p>
        </div>
        <section aria-labelledby="explanation-detail" className="space-y-2">
          <h3 id="explanation-detail" className="font-semibold">Giải thích</h3>
          <p className="whitespace-pre-line break-words">{active.explanation || "Chưa có lời giải cho câu này."}</p>
        </section>
        <AskAi key={active.id} attemptId={attempt.id} questionId={active.id} />
      </div>}
    </dialog>
  </div>;
}
