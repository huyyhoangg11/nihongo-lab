"use client";
import { useActionState, useState } from "react";
import { submitAttempt } from "../actions";
import type { Attempt } from "@/lib/practice/types";
export function Quiz({ attempt }: { attempt: Attempt }) {
  const [state, action, pending] = useActionState(submitAttempt, {});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  return <form action={action} className="space-y-6">
    <input type="hidden" name="attempt_id" value={attempt.id} />
    <p>Đã chọn {Object.keys(answers).length}/{attempt.questions.length} câu. Câu bỏ trống được tính sai. Lựa chọn chưa được lưu khi tải lại trang.</p>
    {attempt.questions.map((q, i) => <fieldset key={q.id} disabled={pending} className="rounded-xl border border-slate-300 p-5">
      <legend className="px-2 font-semibold">Câu {i + 1}</legend><p lang="ja" className="mb-4 whitespace-pre-line text-lg">{q.prompt}</p>
      {q.options.map(o => <label key={o.id} className="flex cursor-pointer items-start gap-3 rounded p-3 hover:bg-slate-100"><input className="mt-1" type="radio" name={`q_${q.id}`} value={o.id} checked={answers[q.id] === o.id} onChange={() => setAnswers({ ...answers, [q.id]: o.id })} /><span lang="ja">{o.content}</span></label>)}
    </fieldset>)}
    {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
    <button className="button" disabled={pending}>{pending ? "Đang chấm…" : "Nộp bài và xem kết quả"}</button>
  </form>;
}
