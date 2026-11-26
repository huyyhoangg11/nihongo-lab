"use client";
import { useActionState } from "react";
import { startAttempt } from "@/app/attempts/actions";
export function StartForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(startAttempt, {});
  return (
    <form action={action} className="shrink-0 lg:w-60" aria-busy={pending}>
      <input type="hidden" name="set_id" value={id} />
      <button className="button w-full gap-3" disabled={pending}>
        {pending ? "Đang mở…" : "Bắt đầu / Tiếp tục"}
        {!pending && <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 5 7 7-7 7" /></svg>}
      </button>
      {state.error && <p role="alert" className="mt-2 text-detail text-text">{state.error}</p>}
    </form>
  );
}
