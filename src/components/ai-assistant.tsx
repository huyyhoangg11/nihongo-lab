"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, useTransition, type RefObject } from "react";
import { askAiGenerate, askAiWriting, deleteAiDraft, listAiDrafts, type AiDraft } from "@/app/ai/actions";
import type { DraftQuestion, TaskOutcome, WritingFeedback } from "@/lib/ai/core";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const DISCLOSURE = "Nội dung bạn nhập được gửi tới Google Gemini. Bản miễn phí của Google có thể dùng dữ liệu này để cải thiện sản phẩm; đừng nhập thông tin cá nhân. AI có thể sai, hãy đối chiếu với giáo trình.";
const NETWORK_ERROR = "Chưa kết nối được. Kiểm tra mạng rồi thử lại.";
const field = "w-full rounded-control border border-border bg-surface px-3 py-2 text-text";

function Questions({ questions }: { questions: DraftQuestion[] }) {
  return <ol className="space-y-3">
    {questions.map((q, i) => <li key={i} className="space-y-2 rounded-control bg-surface-2 p-3">
      <p lang="ja" className="break-words">{i + 1}. {q.prompt}</p>
      <ul className="grid gap-1 text-detail" lang="ja">{q.options.map((o, k) => <li key={k}>{k + 1}) {o}</li>)}</ul>
      <details><summary className="cursor-pointer text-detail font-semibold">Xem đáp án</summary>
        <p className="mt-1 text-detail">Đáp án: <span lang="ja" className="font-semibold">{q.options[q.correct_index]}</span></p>
        <p className="text-detail">{q.explanation}</p></details>
    </li>)}
  </ol>;
}

function Writing() {
  const [text, setText] = useState("");
  const [out, setOut] = useState<TaskOutcome<WritingFeedback> | null>(null);
  const [pending, start] = useTransition();
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (pending) return; start(async () => { try { setOut(await askAiWriting(text)); } catch { setOut({ ok: false, code: "unavailable", message: NETWORK_ERROR }); } }); };
  return <form onSubmit={submit} className="space-y-3">
    <label className="block font-semibold" htmlFor="ai-writing">Câu hoặc đoạn tiếng Nhật của bạn</label>
    <textarea id="ai-writing" lang="ja" rows={5} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} className={field} />
    <p className="text-caption text-text-muted">{text.length}/400 ký tự. {DISCLOSURE}</p>
    <button type="submit" className="button" aria-disabled={pending}>{pending ? "Đang sửa…" : "Sửa bài"}</button>
    <div aria-live="polite" className="space-y-3 text-detail">
      {pending && <p role="status" className="text-text-muted">AI đang chấm bài…</p>}
      {!pending && out && !out.ok && <p role="alert">{out.message}</p>}
      {!pending && out?.ok && <div data-testid="ai-writing-result" className="space-y-3">
        <p className="text-caption font-semibold text-text-muted">Do AI tạo{out.cached ? " (đã lưu, không tốn lượt)" : ""}</p>
        <div><p className="font-semibold">Bản đã sửa</p><p lang="ja" className="break-words text-lg">{out.data.corrected}</p></div>
        {out.data.issues.length > 0 && <div><p className="font-semibold">Các điểm cần sửa</p>
          <ul className="space-y-2">{out.data.issues.map((it, i) => <li key={i} className="rounded-control bg-surface-2 p-3">
            <p lang="ja" className="break-words"><del className="text-text-muted">{it.original}</del> → <span className="font-semibold">{it.fix}</span></p><p>{it.reason}</p></li>)}</ul></div>}
        <div><p className="font-semibold">Nhận xét</p><p>{out.data.overall}</p></div>
      </div>}
    </div>
  </form>;
}

function Generate({ active }: { active: boolean }) {
  const [level, setLevel] = useState("N4");
  const [topic, setTopic] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<AiDraft[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, start] = useTransition();
  const refresh = () => listAiDrafts().then((d) => { setDrafts(d); setLoadFailed(d === null); }).catch(() => setLoadFailed(true));
  useEffect(() => { if (active) void refresh(); }, [active]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); if (pending) return; setError(null);
    start(async () => {
      try { const r = await askAiGenerate(level, topic); if (r.ok) { setTopic(""); await refresh(); } else setError(r.message); }
      catch { setError(NETWORK_ERROR); }
    });
  };
  return <div className="space-y-4">
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-[auto_1fr] items-end gap-3">
        <div><label className="block font-semibold" htmlFor="ai-level">Cấp độ</label>
          <select id="ai-level" value={level} onChange={(e) => setLevel(e.target.value)} className={field}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></div>
        <div><label className="block font-semibold" htmlFor="ai-topic">Chủ đề</label>
          <input id="ai-topic" value={topic} maxLength={60} onChange={(e) => setTopic(e.target.value)} placeholder="Ví dụ: trợ từ へ và に" className={field} /></div>
      </div>
      <p className="text-caption text-text-muted">Tạo 3 câu trắc nghiệm và lưu thành bản nháp riêng của bạn (không vào bộ đề chung). {DISCLOSURE}</p>
      <button type="submit" className="button" aria-disabled={pending}>{pending ? "Đang tạo…" : "Tạo 3 câu nháp"}</button>
      <div aria-live="polite">
        {pending && <p role="status" className="text-detail text-text-muted">AI đang soạn câu hỏi…</p>}
        {!pending && error && <p role="alert" className="text-detail">{error}</p>}
      </div>
    </form>
    <section aria-labelledby="ai-drafts" className="space-y-3">
      <h3 id="ai-drafts" className="font-semibold">Bản nháp của bạn</h3>
      {loadFailed && <p role="alert" className="text-detail">Chưa tải được bản nháp.</p>}
      {drafts?.length === 0 && <p className="text-detail text-text-muted">Chưa có bản nháp nào.</p>}
      <ul aria-label="Bản nháp" className="space-y-3">{drafts?.map((d) => <li key={d.id} className="space-y-2 rounded-control border border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{d.level} · {d.topic} <span className="text-caption font-normal text-text-muted">(nháp, chưa kiểm duyệt)</span></p>
          <Link className="button quiz-cancel" href={`/drafts/${d.id}`} aria-label={`Sửa và lưu bản nháp ${d.topic}`}>Sửa và lưu</Link>
          <button type="button" className="button quiz-cancel" aria-label={`Xóa bản nháp ${d.topic}`} onClick={() => { void deleteAiDraft(d.id).then(refresh); }}>Xóa</button></div>
        <Questions questions={d.questions} />
      </li>)}</ul>
    </section>
  </div>;
}

// usePathname là dữ liệu runtime: tách riêng và đặt trong Suspense để không chặn prerender của layout.
function CloseOnNavigate({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const pathname = usePathname();
  useEffect(() => { dialog.current?.close(); }, [pathname, dialog]);
  return null;
}

export function AiAssistant() {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [tab, setTab] = useState<"writing" | "generate">("writing");
  const tabClass = (on: boolean) => `button ${on ? "" : "quiz-cancel"}`;
  return <>
    <Suspense fallback={null}><CloseOnNavigate dialog={dialog} /></Suspense>
    <button ref={trigger} type="button" aria-haspopup="dialog" title="Trợ lý AI: sửa câu viết, tạo câu luyện" onClick={() => dialog.current?.showModal()}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-border bg-surface px-3 text-detail font-semibold text-text hover:bg-surface-2">
      <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-primary-tint text-caption text-primary-pressed">AI</span>
      <span className="sr-only md:not-sr-only">Trợ lý AI</span>
    </button>
    <dialog ref={dialog} className="result-explanation" aria-labelledby="assistant-title" onClose={() => trigger.current?.focus()}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), textarea, input, select, summary")];
        if (items.length === 0) return;
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = event.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : (at === items.length - 1 ? 0 : at + 1);
        event.preventDefault(); items[next].focus();
      }}>
      <header className="result-explanation-header">
        <h2 id="assistant-title" className="text-heading font-bold">Trợ lý AI</h2>
        <button type="button" autoFocus className="button quiz-cancel" aria-label="Đóng trợ lý AI" onClick={() => dialog.current?.close()}>Đóng</button>
      </header>
      <div className="result-explanation-body space-y-5">
        <div className="flex gap-2" role="group" aria-label="Chọn tính năng">
          <button type="button" className={tabClass(tab === "writing")} aria-pressed={tab === "writing"} onClick={() => setTab("writing")}>Sửa câu viết</button>
          <button type="button" className={tabClass(tab === "generate")} aria-pressed={tab === "generate"} onClick={() => setTab("generate")}>Tạo câu luyện</button>
        </div>
        <div hidden={tab !== "writing"}><Writing /></div>
        <div hidden={tab !== "generate"}><Generate active={tab === "generate"} /></div>
      </div>
    </dialog>
  </>;
}
