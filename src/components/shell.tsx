import Link from "next/link";
export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-3xl space-y-6 px-5 py-8">
    <nav className="flex flex-wrap gap-5 text-teal-800 underline"><Link href="/">Bộ bài</Link><Link href="/history">Lịch sử</Link><Link href="/login">Tài khoản</Link></nav>
    <h1 className="text-3xl font-bold">{title}</h1>{children}
  </main>;
}
