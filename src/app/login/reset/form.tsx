"use client";
import { useActionState } from "react";
import { updatePassword } from "../actions";

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return <form action={action} className="auth-card space-y-5" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    <label className="block font-medium">Mật khẩu mới<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className="field" aria-describedby="reset-hint" /></label>
    <p id="reset-hint" className="text-detail text-text-muted">Từ 8 đến 128 ký tự.</p>
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    <button disabled={pending} className="button w-full">{pending ? "Đang lưu…" : "Đổi mật khẩu"}</button>
  </form>;
}
