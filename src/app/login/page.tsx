import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { createSessionClient } from "@/lib/supabase/server";
import { AuthForm } from "./form";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Tài khoản" };
type Search = Promise<Record<string, string | string[] | undefined>>;

const notices: Record<string, string> = {
  "logout-error": "Chưa đăng xuất được. Vui lòng thử lại.",
  "confirm-error": "Liên kết xác nhận không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại hoặc yêu cầu email mới.",
};

async function Notice({ searchParams }: { searchParams: Search }) {
  const { message } = await searchParams;
  const text = typeof message === "string" ? notices[message] : undefined;
  return text ? <p role="alert" className="notice">{text}</p> : null;
}

async function Account() {
  await connection();
  const client = await createSessionClient();
  const { data } = await client.auth.getUser();
  if (!data.user) return <AuthForm />;
  const { data: profile } = await client.from("profiles").select("display_name").eq("id", data.user.id).maybeSingle();
  return <section className="auth-card space-y-5" aria-labelledby="account-title">
    <div>
      <p className="text-detail text-text-muted">Đang đăng nhập</p>
      <h2 id="account-title" className="mt-1 text-heading font-semibold">{profile?.display_name ?? "Người học"}</h2>
      <p className="mt-1 break-all text-text-muted">{data.user.email}</p>
    </div>
    <Link href="/history" className="button w-full">Xem lịch sử học</Link>
    <form action={signOut}><button className="button quiz-cancel w-full">Đăng xuất</button></form>
  </section>;
}

function AccountSkeleton() {
  return <div role="status" aria-label="Đang tải tài khoản" className="auth-card space-y-4">
    <span className="sr-only">Đang tải tài khoản…</span>
    <div className="skeleton h-12 rounded-control" /><div className="skeleton h-12 rounded-control" /><div className="skeleton h-12 rounded-control" />
  </div>;
}

export default function Login({ searchParams }: { searchParams: Search }) {
  return <Shell title="Tài khoản">
    <p className="text-text-muted">Đăng nhập để lưu kết quả luyện tập và xem lại lịch sử.</p>
    <Suspense><Notice searchParams={searchParams} /></Suspense>
    <Suspense fallback={<AccountSkeleton />}><Account /></Suspense>
  </Shell>;
}
