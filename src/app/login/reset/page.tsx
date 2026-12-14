import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { createSessionClient } from "@/lib/supabase/server";
import { ResetForm } from "./form";

export const metadata: Metadata = { title: "Đặt lại mật khẩu" };

async function Content() {
  await connection();
  const client = await createSessionClient();
  const { data } = await client.auth.getUser();
  if (!data.user) return <div role="alert" className="auth-card space-y-4">
    <p>Liên kết đặt lại đã hết hạn hoặc không hợp lệ.</p>
    <Link href="/login/recover?mode=reset" className="button w-full">Yêu cầu thư mới</Link>
  </div>;
  return <ResetForm />;
}

export default function Reset() {
  return <Shell title="Đặt lại mật khẩu">
    <Suspense fallback={<div role="status" aria-label="Đang kiểm tra liên kết" className="auth-card"><div className="skeleton h-12 rounded-control" /></div>}><Content /></Suspense>
  </Shell>;
}
