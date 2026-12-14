import type { Metadata } from "next";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { RecoverForm } from "./form";

export const metadata: Metadata = { title: "Khôi phục tài khoản" };

async function Form({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { mode } = await searchParams;
  return <RecoverForm initial={mode === "resend" ? "resend" : "reset"} />;
}

export default function Recover({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <Shell title="Khôi phục tài khoản">
    <p className="text-text-muted">Nhập email đã đăng ký. Chúng tôi luôn trả lời giống nhau để không lộ email nào có tài khoản.</p>
    <Suspense><Form searchParams={searchParams} /></Suspense>
  </Shell>;
}
