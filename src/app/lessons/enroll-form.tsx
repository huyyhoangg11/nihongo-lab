"use client";
import { useActionState } from "react";
import { enrollLesson } from "./actions";

export function EnrollForm({ id, label }: { id: string; label: string }) {
  const [state, action, pending] = useActionState(enrollLesson, {});
  return <form action={action} aria-busy={pending}>
    <input type="hidden" name="lesson_id" value={id} />
    <button className="button w-full sm:w-auto" disabled={pending}>{pending ? "Đang thêm…" : label}</button>
    {state.error && <p role="alert" className="mt-2 text-detail text-text">{state.error}</p>}
  </form>;
}
