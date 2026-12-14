"use server";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string };
const unavailable = "Không kết nối được dịch vụ đăng nhập. Vui lòng thử lại.";
const validEmail = (email: string) => email.includes("@") && email.length <= 254;
const validPassword = (password: string) => password.length >= 8 && password.length <= 128;

export async function authenticate(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const signup = form.get("mode") === "signup";
  const displayName = String(form.get("display_name") ?? "").trim();
  if (!validEmail(email) || !validPassword(password))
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
  } catch { return { error: unavailable }; }
  redirect("/history");
}

// B8: làm thử bằng Supabase anonymous sign-in; chấm điểm vẫn ở server, lịch sử giữ được khi nâng cấp tài khoản.
export async function startTrial(): Promise<AuthState> {
  const client = await createSessionClient();
  try {
    const { error } = await client.auth.signInAnonymously();
    if (error) return { error: "Chưa mở được chế độ làm thử. Hãy đăng ký tài khoản hoặc thử lại sau." };
  } catch { return { error: unavailable }; }
  redirect("/");
}

// Nâng tài khoản làm thử thành tài khoản thật: giữ nguyên user id nên lịch sử không mất.
export async function upgradeAccount(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const displayName = String(form.get("display_name") ?? "").trim();
  if (!validEmail(email) || !validPassword(password)) return { error: "Nhập email hợp lệ và mật khẩu từ 8 đến 128 ký tự." };
  if (!displayName || displayName.length > 100) return { error: "Tên hiển thị cần từ 1 đến 100 ký tự." };
  const client = await createSessionClient();
  try {
    const { error } = await client.auth.updateUser({ email, password, data: { display_name: displayName } });
    if (error) return { error: "Chưa lưu được tài khoản. Email có thể đã được dùng hoặc phiên làm thử đã hết hạn." };
  } catch { return { error: unavailable }; }
  return { message: "Hãy kiểm tra email để xác nhận. Sau khi xác nhận, lịch sử làm thử sẽ gắn với tài khoản này." };
}

// B6: phản hồi trung tính để không lộ email nào đã đăng ký.
export async function recoverAccount(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim();
  const resend = form.get("kind") === "resend";
  if (!validEmail(email)) return { error: "Nhập một địa chỉ email hợp lệ." };
  const client = await createSessionClient();
  try {
    const { error } = resend ? await client.auth.resend({ type: "signup", email }) : await client.auth.resetPasswordForEmail(email);
    if (error?.status === 429) return { error: "Bạn thao tác quá nhanh. Hãy đợi vài phút rồi thử lại." };
  } catch { return { error: unavailable }; }
  return { message: `Nếu email này có tài khoản${resend ? " chưa xác nhận" : ""}, chúng tôi đã gửi thư. Kiểm tra cả mục thư rác.` };
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (!validPassword(password)) return { error: "Mật khẩu cần từ 8 đến 128 ký tự." };
  const client = await createSessionClient();
  try {
    const { data } = await client.auth.getUser();
    if (!data.user) return { error: "Liên kết đặt lại đã hết hạn. Hãy yêu cầu thư mới." };
    const { error } = await client.auth.updateUser({ password });
    if (error) return { error: "Chưa đổi được mật khẩu. Hãy chọn mật khẩu khác hoặc yêu cầu thư mới." };
  } catch { return { error: unavailable }; }
  redirect("/history");
}

export async function signOut() {
  const client = await createSessionClient();
  const { error } = await client.auth.signOut();
  if (error) redirect("/login?message=logout-error");
  redirect("/login");
}
