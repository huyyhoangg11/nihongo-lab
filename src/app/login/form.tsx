"use client";
import { useActionState, useState } from "react";
import { authenticate } from "./actions";

export function AuthForm() {
  const [signup, setSignup] = useState(false);
  const [state, action, pending] = useActionState(authenticate, {});
  return <form action={action} className="space-y-4">
    <input type="hidden" name="mode" value={signup ? "signup" : "login"} />
    {signup && <label className="block">Tên hiển thị<input name="display_name" required maxLength={100} autoComplete="nickname" className="field" /></label>}
    <label className="block">Email<input name="email" type="email" required maxLength={254} autoComplete="email" className="field" /></label>
    <label className="block">Mật khẩu<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} className="field" /></label>
    {state.error && <p role="alert" className="text-red-700">{state.error}</p>}
    {state.message && <p role="status">{state.message}</p>}
    <button disabled={pending} className="button">{pending ? "Đang xử lý…" : signup ? "Đăng ký" : "Đăng nhập"}</button>
    <button type="button" disabled={pending} onClick={() => setSignup(!signup)} className="block underline">{signup ? "Đã có tài khoản? Đăng nhập" : "Chưa có tài khoản? Đăng ký"}</button>
  </form>;
}
