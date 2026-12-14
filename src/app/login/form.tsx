"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { authenticate, startTrial, upgradeAccount } from "./actions";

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
    {!signup && <p className="text-detail"><Link href="/login/recover?mode=reset" className="text-primary-pressed underline">Quên mật khẩu?</Link>{" · "}<Link href="/login/recover?mode=resend" className="text-primary-pressed underline">Gửi lại email xác nhận</Link></p>}
  </form>;
}

export function TrialForm() {
  const [state, action, pending] = useActionState(startTrial, {});
  return <form action={action} className="auth-card space-y-3" aria-busy={pending}>
    <h2 className="font-semibold">Chưa muốn đăng ký?</h2>
    <p className="text-detail text-text-muted">Làm thử ngay; kết quả được giữ khi bạn tạo tài khoản sau đó. Đăng xuất hoặc hết phiên khi chưa tạo tài khoản sẽ mất lịch sử làm thử.</p>
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    <button disabled={pending} className="button quiz-cancel w-full">{pending ? "Đang mở…" : "Làm thử không cần tài khoản"}</button>
  </form>;
}

export function UpgradeForm() {
  const [state, action, pending] = useActionState(upgradeAccount, {});
  return <form action={action} className="space-y-4" aria-busy={pending} onReset={(event) => event.preventDefault()}>
    <h3 className="font-semibold">Lưu tài khoản để giữ lịch sử</h3>
    <label className="block font-medium">Tên hiển thị<input name="display_name" required maxLength={100} autoComplete="nickname" className="field" /></label>
    <label className="block font-medium">Email<input name="email" type="email" required maxLength={254} autoComplete="email" className="field" /></label>
    <label className="block font-medium">Mật khẩu<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className="field" /></label>
    {state.error && <p role="alert" className="notice">{state.error}</p>}
    {state.message && <p role="status" className="notice">{state.message}</p>}
    <button disabled={pending} className="button w-full">{pending ? "Đang lưu…" : "Lưu tài khoản"}</button>
  </form>;
}
