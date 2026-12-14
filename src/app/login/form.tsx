"use client";
import { useActionState, useState } from "react";
import { authenticate } from "./actions";

export function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [state, action, pending] = useActionState(authenticate, {});
  const signup = mode === "signup";
  return <form action={action} className="auth-card space-y-5" aria-busy={pending}
    // React resets uncontrolled fields after an action; keep what the user typed so errors can be corrected.
    onReset={(event) => event.preventDefault()}>
    <fieldset className="segmented" disabled={pending}>
      <legend className="sr-only">Chọn thao tác</legend>
      {([["login", "Đăng nhập"], ["signup", "Đăng ký"]] as const).map(([value, label]) => <label key={value} className="segmented-option">
        <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} />
        <span>{label}</span>
      </label>)}
    </fieldset>
    {signup && <label className="block font-medium">Tên hiển thị<input name="display_name" required maxLength={100} autoComplete="nickname" className="field" /></label>}
    <label className="block font-medium">Email<input name="email" type="email" required maxLength={254} autoComplete="email" className="field" /></label>
    <div>
      <label className="block font-medium" htmlFor="auth-password">Mật khẩu</label>
      <div className="relative">
        <input id="auth-password" name="password" type={showPassword ? "text" : "password"} required minLength={8} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} className="field pr-24" aria-describedby="auth-password-hint" />
        <button type="button" className="field-toggle" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Ẩn" : "Hiện"}<span className="sr-only"> mật khẩu</span></button>
      </div>
      <p id="auth-password-hint" className="mt-2 text-detail text-text-muted">{signup ? "Từ 8 đến 128 ký tự." : "Nhập mật khẩu đã đăng ký."}</p>
    </div>
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    {state.message && <p role="status" className="notice">{state.message}</p>}
    <button disabled={pending} className="button w-full">{pending ? "Đang xử lý…" : signup ? "Tạo tài khoản" : "Đăng nhập"}</button>
  </form>;
}
