"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createSetFromDraft, updateDraft } from "@/app/sets/actions";

export type EditableQuestion = { prompt: string; options: string[]; correct_index: number; explanation: string };
const field = "w-full rounded-control border border-border bg-surface px-3 py-2 text-text";

export function DraftEditor({ id, initialTopic, level, source, initialQuestions }: { id: string; initialTopic: string; level: string; source: string; initialQuestions: EditableQuestion[] }) {
  const router = useRouter();
  const [questions, setQuestions] = useState(initialQuestions);
  const [title, setTitle] = useState(source === "ocr" ? "Đề từ ảnh" : `${level} · ${initialTopic}`);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const edit = (i: number, patch: Partial<EditableQuestion>) => setQuestions((qs) => qs.map((q, k) => (k === i ? { ...q, ...patch } : q)));
  const setOption = (i: number, k: number, value: string) => edit(i, { options: questions[i].options.map((o, n) => (n === k ? value : o)) });
  const run = (work: () => Promise<void>) => start(async () => { setMessage(null); try { await work(); } catch { setMessage({ kind: "error", text: "Chưa kết nối được. Kiểm tra mạng rồi thử lại." }); } });
  const save = () => run(async () => {
    const r = await updateDraft(id, initialTopic, level, questions);
    setMessage(r.ok ? { kind: "ok", text: "Đã lưu bản nháp." } : { kind: "error", text: r.message });
  });
  const convert = () => run(async () => {
    const saved = await updateDraft(id, initialTopic, level, questions);
    if (!saved.ok) return setMessage({ kind: "error", text: saved.message });
    const r = await createSetFromDraft(id, title);
    if (r.ok) router.push("/my-sets"); else setMessage({ kind: "error", text: r.message });
  });
  return <div className="space-y-6">
    <ol className="space-y-5">
      {questions.map((q, i) => <li key={i} className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card">
        <fieldset className="space-y-3">
          <legend className="font-semibold">Câu {i + 1}</legend>
          <div><label className="block text-detail font-semibold" htmlFor={`p-${i}`}>Nội dung</label>
            <textarea id={`p-${i}`} lang="ja" rows={2} maxLength={300} value={q.prompt} onChange={(e) => edit(i, { prompt: e.target.value })} className={field} /></div>
          <div role="radiogroup" aria-label={`Đáp án đúng của câu ${i + 1}`} className="space-y-2">
            {q.options.map((o, k) => <div key={k} className="flex items-center gap-3">
              <input type="radio" name={`correct-${i}`} checked={q.correct_index === k} onChange={() => edit(i, { correct_index: k })} aria-label={`Chọn lựa chọn ${k + 1} là đáp án đúng`} className="size-5 shrink-0" />
              <input lang="ja" value={o} maxLength={80} onChange={(e) => setOption(i, k, e.target.value)} aria-label={`Lựa chọn ${k + 1} của câu ${i + 1}`} className={field} />
            </div>)}
          </div>
          <div><label className="block text-detail font-semibold" htmlFor={`e-${i}`}>Lời giải</label>
            <textarea id={`e-${i}`} rows={2} maxLength={600} value={q.explanation} onChange={(e) => edit(i, { explanation: e.target.value })} className={field} /></div>
        </fieldset>
      </li>)}
    </ol>
    <section aria-labelledby="save-set" className="space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card">
      <h2 id="save-set" className="text-heading font-semibold">Lưu thành bộ đề riêng</h2>
      <label className="block text-detail font-semibold" htmlFor="set-title">Tên bộ đề</label>
      <input id="set-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} className={field} />
      <p className="text-caption text-text-muted">Bộ đề mặc định riêng tư: chỉ bạn làm được. Bạn có thể chia sẻ bằng liên kết hoặc đề xuất công khai ở trang “Bộ đề của tôi”. Hãy kiểm tra đáp án trước khi lưu; AI có thể đọc/đoán sai.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="button quiz-cancel" aria-disabled={pending} onClick={() => { if (!pending) void save(); }}>Lưu nháp</button>
        <button type="button" className="button" aria-disabled={pending} onClick={() => { if (!pending) void convert(); }}>{pending ? "Đang lưu…" : "Lưu thành bộ đề"}</button>
      </div>
      <div aria-live="polite">{message && <p role={message.kind === "error" ? "alert" : "status"} className="text-detail">{message.text}</p>}</div>
    </section>
  </div>;
}
