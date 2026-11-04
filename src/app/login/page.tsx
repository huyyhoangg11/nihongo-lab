import { Suspense } from "react";
import { AuthForm } from "./form";
import { Shell } from "@/components/shell";
async function Notice({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  return params.message ? <p role="alert">{params.message === "logout-error" ? "Chưa đăng xuất được. Vui lòng thử lại." : "Liên kết xác nhận không hợp lệ hoặc đã hết hạn. Hãy thử đăng nhập hoặc yêu cầu email mới từ quản trị viên."}</p> : null;
}
export default function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Shell title="Tài khoản"><Suspense><Notice searchParams={searchParams} /></Suspense><AuthForm /></Shell>;
}
