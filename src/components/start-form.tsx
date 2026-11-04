"use client";
import { useActionState } from "react";
import { startAttempt } from "@/app/attempts/actions";
export function StartForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(startAttempt, {});
  return <form action={action} className="mt-4"><input type="hidden" name="set_id" value={id} /><button className="button" disabled={pending}>{pending ? "Đang mở…" : "Bắt đầu / Tiếp tục"}</button>{state.error && <p role="alert" className="mt-2 text-red-700">{state.error}</p>}</form>;
}
