"use server";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string };
export async function authenticate(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const signup = form.get("mode") === "signup";
  const displayName = String(form.get("display_name") ?? "").trim();
  if (!email.includes("@") || email.length > 254 || password.length < 8 || password.length > 128)
    return { error: "Nhập email hợp lệ và mật khẩu từ 8 đến 128 ký tự." };
  if (signup && (!displayName || displayName.length > 100))
    return { error: "Tên hiển thị cần từ 1 đến 100 ký tự." };
  const client = await createSessionClient();
  try {
    if (signup) {
      const { data, error } = await client.auth.signUp({ email, password, options: { data: { display_name: displayName } } });
      if (error) return { error: "Chưa đăng ký được. Kiểm tra thông tin hoặc thử lại sau." };
      if (!data.session) return { message: "Hãy kiểm tra email để xác nhận tài khoản, rồi đăng nhập." };
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) return { error: "Đăng nhập thất bại. Kiểm tra email, mật khẩu và xác nhận email." };
    }
  } catch { return { error: "Không kết nối được dịch vụ đăng nhập. Vui lòng thử lại." }; }
  redirect("/history");
}
export async function signOut() {
  const client = await createSessionClient();
  const { error } = await client.auth.signOut();
  if (error) redirect("/login?message=logout-error");
  redirect("/login");
}
