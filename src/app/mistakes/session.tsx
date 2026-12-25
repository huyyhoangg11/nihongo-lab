"use client";
import Link from "next/link";
import { useRef, useEffect, useState, useTransition } from "react";
import { Progress, cardClass } from "@/components/study-ui";
import type { MistakeAnswer, MistakeQuestion } from "@/lib/study/data";
import { answerMistake } from "./actions";

export function MistakeSession({ questions, dueTotal }: { questions: MistakeQuestion[]; dueTotal: number }) {
  const [queue, setQueue] = useState(questions);
  const [picked, setPicked] = useState<string | null>(null);
  const [result, setResult] = useState<MistakeAnswer | null>(null);
  const [cleared, setCleared] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const nextRef = useRef<HTMLButtonElement>(null);
  const q = queue[0];

  useEffect(() => { if (result) nextRef.current?.focus(); }, [result]);

  function choose(optionId: string) {
    if (!q || result || pending) return;
    setError(""); setPicked(optionId);
    start(async () => {
      const res = await answerMistake(q.question_id, optionId);
      if (!res.ok) { setPicked(null); return setError(res.error); }
      setResult(res);
    });
  }
  function next() {
    if (!result) return;
    setQueue((list) => result.correct ? list.slice(1) : [...list.slice(1), list[0]]);
    if (result.correct) setCleared((n) => n + 1);
    setPicked(null); setResult(null);
  }

  if (!q) return <section role="status" className={`${cardClass} px-6 py-10 text-center`}>
    <p aria-hidden="true" className="text-3xl">✓</p>
    <h2 className="mt-3 text-heading font-semibold">Đã ôn xong các câu đến hạn</h2>
    <p className="mt-2 text-text-muted">{dueTotal > questions.length ? `Còn ${dueTotal - questions.length} câu đến hạn nữa.` : "Câu trả lời đúng sẽ quay lại sau vài ngày; đúng ba lần liên tiếp thì rời sổ lỗi sai."}</p>
    <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
      {dueTotal > questions.length && <Link className="button" href="/mistakes" prefetch={false}>Ôn tiếp</Link>}
      <Link className="button quiz-cancel" href="/today">Về trang Hôm nay</Link>
    </div>
  </section>;

  return <section aria-label="Ôn câu sai" className="space-y-4">
    <div>
      <p className="mb-2 flex justify-between text-detail text-text-muted"><span>Câu {Math.min(cleared + 1, questions.length)}/{questions.length}</span><span>Từng sai {q.wrong_count} lần</span></p>
      <Progress value={cleared} max={questions.length} label={`Đã đúng ${cleared}/${questions.length} câu`} />
    </div>
    <article className={`${cardClass} p-5 sm:p-7`}>
      <h2 className="break-words text-heading font-semibold leading-snug">{q.prompt}</h2>
      <div role="group" aria-label="Các lựa chọn" className="mt-5 space-y-3">
        {q.options.map((o, i) => {
          const isCorrect = result && o.id === result.correct_option_id;
          const isWrongPick = result && o.id === picked && !result.correct;
          return <button key={o.id} type="button" disabled={!!result || pending} onClick={() => choose(o.id)}
            className={`quiz-option w-full text-left ${picked === o.id && !result ? "quiz-option-selected" : ""} ${isCorrect ? "result-correct" : ""} ${isWrongPick ? "result-incorrect" : ""}`}>
            <span aria-hidden="true" className="font-semibold text-text-muted">{i + 1}.</span>
            <span className="min-w-0 flex-1 break-words">{o.content}</span>
            {isCorrect && <span className="shrink-0 text-detail font-semibold">✓ Đúng</span>}
            {isWrongPick && <span className="shrink-0 text-detail font-semibold">✕ Bạn chọn</span>}
          </button>;
        })}
      </div>
    </article>
    {error && <p role="alert" className="notice text-detail">{error}</p>}
    {result && <section role="status" className={`${cardClass} p-5`}>
      <p className="font-semibold">{result.correct ? (result.resolved ? "Chính xác — câu này đã rời sổ lỗi sai." : "Chính xác!") : "Chưa đúng — câu này sẽ quay lại trong lượt ôn."}</p>
      <p className="mt-2 break-words text-detail text-text-muted">{result.explanation}</p>
      <button ref={nextRef} type="button" className="button mt-4 w-full sm:w-auto" onClick={next}>Câu tiếp theo</button>
    </section>}
  </section>;
}
