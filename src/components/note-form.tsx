"use client";
import { useActionState, useState } from "react";
import { saveNote, type NoteState } from "@/app/notes/actions";

export function NoteForm({ itemId, note, open = false }: { itemId: string; note: string | null; open?: boolean }) {
  // Ô nhập có điều khiển: React 19 đặt lại form chưa điều khiển về defaultValue cũ sau khi lưu.
  const [text, setText] = useState(note ?? "");
  const [state, action, pending] = useActionState<NoteState, FormData>(async (prev, form) => {
    const result = await saveNote(prev, form);
    if (result.ok) setText(String(form.get("body") ?? "").trim());
    return result;
  }, {});
  const hasNote = state.ok ? state.hasNote : !!note;
  return <details className="note-details mt-3 rounded-control border border-border bg-surface-2/60" open={open || undefined}>
    <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-detail font-semibold text-primary-pressed">
      <span>{hasNote ? "Ghi chú của bạn" : "Thêm ghi chú"}</span>
      {hasNote && <span aria-hidden="true" className="rounded-full bg-primary-tint px-2 py-0.5 text-caption">Đã có</span>}
    </summary>
    <form action={action} aria-busy={pending} className="space-y-2 px-3 pb-3">
      <input type="hidden" name="item_id" value={itemId} />
      <label className="sr-only" htmlFor={`note-${itemId}`}>Ghi chú riêng cho mục này</label>
      <textarea id={`note-${itemId}`} name="body" rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Mẹo nhớ, ví dụ của riêng bạn…" className="field !mt-0 w-full" />
      <div className="flex flex-wrap items-center gap-3">
        <button className="button" disabled={pending}>{pending ? "Đang lưu…" : "Lưu ghi chú"}</button>
        {state.message && <p role="status" className="text-detail text-text-muted">{state.message}</p>}
        {state.error && <p role="alert" className="text-detail text-text">{state.error}</p>}
      </div>
    </form>
  </details>;
}
