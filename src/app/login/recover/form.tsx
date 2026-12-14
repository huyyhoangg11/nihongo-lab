"use client";
import { useActionState } from "react";
import Link from "next/link";
import { recoverAccount } from "../actions";

export function RecoverForm({ initial }: { initial: "reset" | "resend" }) {
  const [state, action, pending] = useActionState(recoverAccount, {});
  return <form action={action} className="auth-card space-y-5" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    <fieldset className="segmented" disabled={pending}>
      <legend className="sr-only">Bạn cần gì?</legend>
      {([["reset", "Quên mật khẩu"], ["resend", "Gửi lại email xác nhận"]] as const).map(([value, label]) => <label key={value} className="segmented-option px-2 text-center text-detail">
        <input type="radio" name="kind" value={value} defaultChecked={initial === value} />
        <span>{label}</span>
      </label>)}
    </fieldset>
    <label className="block font-medium">Email<input name="email" type="email" required maxLength={254} autoComplete="email" className="field" /></label>
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    {state.message && <p role="status" className="notice">{state.message}</p>}
    <button disabled={pending} className="button w-full">{pending ? "Đang gửi…" : "Gửi email"}</button>
    <p className="text-detail"><Link href="/login" className="text-primary-pressed underline">Quay lại đăng nhập</Link></p>
  </form>;
}
