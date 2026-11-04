import Link from "next/link";
import { StartForm } from "@/components/start-form";
import { Suspense } from "react";
import { connection } from "next/server";
import { readPublishedN3Sets } from "@/lib/practice-sets/read";

async function PracticeSets() {
  await connection();
  let sets: Awaited<ReturnType<typeof readPublishedN3Sets>>;
  try {
    sets = await readPublishedN3Sets();
  } catch {
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-900">
        <h3 className="font-semibold">Chưa tải được bộ bài</h3>
        <p className="mt-2">Kết nối có thể đang gián đoạn. Bạn hãy thử lại sau một chút.</p>
        <form action="/" method="get" className="mt-4">
          <button type="submit" className="cursor-pointer rounded-lg border border-red-300 px-4 py-2 font-medium focus-visible:outline-2 focus-visible:outline-offset-4">Thử lại</button>
        </form>
      </div>
    );
  }

  if (sets.length === 0) {
    return (
      <div role="status" className="rounded-2xl border border-dashed border-slate-300 bg-white p-8">
        <h3 className="font-semibold">Chưa có bộ N3 được xuất bản</h3>
        <p className="mt-2 text-slate-600">Nội dung đang được chuẩn bị. Bạn hãy quay lại sau nhé.</p>
      </div>
    );
  }

  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {sets.map((set) => (
        <li key={set.id} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <span className="w-fit rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-800">JLPT {set.level}</span>
          <h3 className="mt-4 break-words text-xl font-semibold">{set.title}</h3>
          {set.description && <p className="mt-3 break-words leading-7 text-slate-600">{set.description}</p>}
          <div className="mt-auto pt-6">{set.ready ? <><p>{set.question_count} câu · Một đáp án mỗi câu</p><StartForm id={set.id} /></> : <p className="text-sm text-slate-500">Đang chuẩn bị câu hỏi · Chưa mở làm bài</p>}</div>
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a href="#bo-bai" className="sr-only focus:not-sr-only focus:block focus:p-4">Đến danh sách bộ bài</a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <span className="text-xl font-bold tracking-tight">Nihongo Lab<span className="text-teal-700">.</span></span>
          <nav className="flex flex-wrap gap-4 text-sm underline"><Link href="/history">Lịch sử</Link><Link href="/login">Tài khoản</Link></nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-20">
        <p className="text-sm font-semibold uppercase tracking-widest text-teal-700">Học từng chút, vững từng ngày</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl">Cùng luyện tiếng Nhật N3</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">Ôn ngữ pháp, từ vựng và đọc hiểu qua những bộ câu hỏi ngắn.</p>
        <aside className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-5 leading-7 text-amber-950">
          Chọn bộ bài, đăng nhập và bắt đầu luyện tập. Bạn sẽ xem điểm và giải thích sau khi nộp. Bộ demo chưa có câu hỏi nên không thể bắt đầu.
        </aside>
        <section id="bo-bai" aria-labelledby="sets-heading" className="mt-12 scroll-mt-6">
          <h2 id="sets-heading" className="mb-6 text-2xl font-semibold">Bộ bài N3</h2>
          <Suspense fallback={<div role="status" className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Đang tải bộ bài N3…</div>}>
            <PracticeSets />
          </Suspense>
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-5 pb-8 text-sm text-slate-500 sm:px-8">Tài liệu luyện tập bổ sung cho người học tiếng Nhật.</footer>
    </div>
  );
}
