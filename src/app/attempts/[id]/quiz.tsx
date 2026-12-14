"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { saveDraft, submitAttempt } from "../actions";
import type { Attempt } from "@/lib/practice/types";
export function Quiz({ attempt }: { attempt: Attempt }) {
  const [state, action, pending] = useActionState(submitAttempt, {});
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(attempt.answers ?? {}).filter((entry): entry is [string, string] => typeof entry[1] === "string")));
  const [draft, setDraft] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const latest = useRef(answers);
  const dirty = useRef(false);
  const inflight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Lưu nháp tuần tự: luôn gửi bản mới nhất, không để hai yêu cầu đảo thứ tự.
  async function flush() {
    if (inflight.current) return;
    inflight.current = true;
    try {
      while (dirty.current) {
        dirty.current = false;
        setDraft("saving");
        let failed = false;
        try { failed = Boolean((await saveDraft(attempt.id, latest.current)).error); } catch { failed = true; }
        if (failed) { setDraft("error"); return; }
        setDraft(dirty.current ? "saving" : "saved");
      }
    } finally { inflight.current = false; }
  }
  function choose(question: string, option: string) {
    latest.current = { ...latest.current, [question]: option };
    setAnswers(latest.current);
    dirty.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 400);
  }
  const confirmation = useRef<HTMLDialogElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const answered = Object.keys(answers).length;
  const total = attempt.questions.length;

  return <form action={action} className="space-y-6" aria-busy={pending}
    // An action returning an error still triggers React's native form reset.
    // Keep radio DOM values aligned with answers so retry sends the same choices.
    onReset={(event) => event.preventDefault()} onSubmit={(event) => {
    clearTimeout(timer.current);
    if (pending || !confirmation.current?.open) {
      event.preventDefault();
      if (!pending) confirmation.current?.showModal();
    }
  }}>
    <input type="hidden" name="attempt_id" value={attempt.id} />
    <div className="rounded-card border border-border bg-surface p-5 shadow-card">
      <p id="quiz-progress" aria-live="polite" className="font-semibold">Đã chọn {answered}/{total} câu</p>
      <progress className="quiz-progress mt-3" aria-labelledby="quiz-progress" value={answered} max={total || 1} />
      <p role="status" className="mt-3 text-detail text-text-muted">
        {draft === "saving" ? "Đang lưu nháp…" : draft === "saved" ? "Đã lưu nháp — tải lại trang vẫn giữ lựa chọn." : draft === "error" ? "Chưa lưu được nháp. Lựa chọn vẫn còn trên trang." : "Lựa chọn được lưu nháp tự động."}
        {draft === "error" && <> <button type="button" className="underline" onClick={() => { dirty.current = true; void flush(); }}>Thử lưu lại</button></>}
      </p>
      <p className="mt-3 text-detail text-text-muted">Câu bỏ trống được tính sai. Khi đang ở một câu, nhấn phím 1–4 để chọn đáp án.</p>
    </div>
    {attempt.questions.map((q, i) => <fieldset key={q.id} disabled={pending} className="min-w-0 rounded-card border border-border bg-surface p-5 shadow-card sm:p-6"
      onKeyDown={(event) => {
        // Phím tắt 1–4: chọn đáp án khi tiêu điểm đang ở trong câu hỏi.
        const option = q.options[Number(event.key) - 1];
        if (!option || event.ctrlKey || event.metaKey || event.altKey) return;
        event.preventDefault();
        choose(q.id, option.id);
      }}>
      <legend className="rounded-full border border-border bg-surface px-3 py-1 text-detail font-semibold">Câu {i + 1}</legend>
      <p lang="ja" className="mb-5 whitespace-pre-line break-words text-lg">{q.prompt}</p>
      <div className="space-y-3">
        {q.options.map(o => <label key={o.id} className={`quiz-option ${answers[q.id] === o.id ? "quiz-option-selected" : ""}`}>
          <input className="mt-1.5 h-5 w-5 shrink-0" type="radio" name={`q_${q.id}`} value={o.id} checked={answers[q.id] === o.id} onChange={() => choose(q.id, o.id)} />
          <span lang="ja" className="min-w-0 break-words">{o.content}</span>
        </label>)}
      </div>
    </fieldset>)}
    <button ref={submitButton} type="submit" className="button w-full sm:w-auto" disabled={pending}>Nộp bài và xem kết quả</button>
    <dialog ref={confirmation} className="quiz-confirmation" aria-labelledby="confirm-title" aria-describedby="confirm-description"
      onCancel={(event) => { if (pending) event.preventDefault(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (!first || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first)?.focus();
        }
      }}
      onClose={() => submitButton.current?.focus()}>
      <div className="space-y-5">
        <h2 id="confirm-title" className="text-title font-bold">Nộp bài luyện tập?</h2>
        <div id="confirm-description" className="space-y-3">
          <p>Bạn đã chọn <strong>{answered}/{total}</strong> câu.</p>
          <p className="rounded-control bg-surface-2 p-4">{answered < total ? `Còn ${total - answered} câu bỏ trống, sẽ được tính sai.` : "Bạn đã trả lời tất cả câu hỏi."}</p>
          <p className="text-detail text-text-muted">Sau khi nộp, bạn sẽ xem điểm và lời giải, nhưng không thể đổi đáp án của lượt này.</p>
        </div>
        {state.error && <p role="alert" className="rounded-control border border-border p-4">{state.error}</p>}
        <p role="status" className="text-detail text-text-muted">{pending ? "Đang chấm bài, vui lòng chờ…" : ""}</p>
        <div className="flex flex-col gap-3">
          <button type="button" autoFocus className="button quiz-cancel" disabled={pending} onClick={() => confirmation.current?.close()}>Quay lại làm bài</button>
          <button type="submit" className="button" disabled={pending}>{pending ? "Đang chấm…" : "Xác nhận nộp bài"}</button>
        </div>
      </div>
    </dialog>
  </form>;
}
