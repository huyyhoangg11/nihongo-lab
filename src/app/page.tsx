import Link from "next/link";
import { StartForm } from "@/components/start-form";
import { Suspense } from "react";
import { connection } from "next/server";
import { readPublishedN3Sets } from "@/lib/practice/sets";

function PracticeSetsSkeleton() {
  return (
    <div role="status" aria-label="Đang tải bộ bài N3…">
      <p className="mb-4 text-detail text-text-muted">Đang tải bộ bài N3…</p>
      <div aria-hidden="true" className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface shadow-card">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="w-full space-y-4 lg:max-w-lg">
              <div className="skeleton h-6 w-20 rounded-full" />
              <div className="skeleton h-7 w-3/4 rounded-control" />
              <div className="skeleton h-5 w-full rounded-control" />
              <div className="skeleton h-5 w-1/2 rounded-control" />
            </div>
            <div className="skeleton h-12 w-full shrink-0 rounded-control lg:w-60" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function PracticeSets() {
  await connection();
  let sets: Awaited<ReturnType<typeof readPublishedN3Sets>>;
  try {
    sets = await readPublishedN3Sets();
  } catch {
    return (
      <div role="alert" className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-8">
        <p aria-hidden="true" className="mb-4 text-heading">ⓘ</p>
        <h3 className="text-heading font-semibold">Chưa tải được bộ bài</h3>
        <p className="mt-2 text-text-muted">Kết nối có thể đang gián đoạn. Bạn hãy thử lại sau một chút.</p>
        <form action="/" method="get" className="mt-4">
          <button type="submit" className="button">Thử lại</button>
        </form>
      </div>
    );
  }

  if (sets.length === 0) {
    return (
      <div role="status" className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-8">
        <p className="mb-4 text-detail font-semibold text-text-muted">Nội dung sắp có</p>
        <h3 className="text-heading font-semibold">Chưa có bộ N3 được xuất bản</h3>
        <p className="mt-2 text-text-muted">Nội dung đang được chuẩn bị. Bạn hãy quay lại sau nhé.</p>
      </div>
    );
  }

  return (
    <ul aria-label="Danh sách bộ bài N3" className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface shadow-card">
      {sets.map((set) => (
        <li key={set.id} className="flex min-w-0 flex-col gap-6 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-surface-2 px-3 py-1 text-caption font-semibold text-primary-pressed">JLPT {set.level}</span>
            <h3 className="mt-3 break-words text-heading font-semibold">{set.title}</h3>
            {set.description && <p className="mt-2 break-words text-detail text-text-muted">{set.description}</p>}
            <p className="mt-3 text-detail text-text-muted">{set.ready ? `${set.question_count} câu · Một đáp án mỗi câu` : "Đang chuẩn bị câu hỏi · Chưa mở làm bài"}</p>
          </div>
          {set.ready && <StartForm id={set.id} />}
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  return (
    <div>
      <a href="#bo-bai" className="sr-only focus:not-sr-only focus:block focus:p-4">Đến danh sách bộ bài</a>
      <main className="page-shell mx-auto max-w-6xl py-8 sm:py-12">
        <p className="text-detail font-semibold text-primary-pressed">Học từng chút, vững từng ngày</p>
        <h1 className="page-title mt-3 max-w-3xl">Cùng luyện tiếng Nhật N3</h1>
        <p className="mt-4 max-w-2xl text-text-muted">Ôn ngữ pháp, từ vựng và đọc hiểu qua những bộ câu hỏi ngắn.</p>
        <aside className="mt-6 rounded-card border border-border bg-surface-2 p-5 text-detail">
          Chọn bộ bài, đăng nhập và bắt đầu luyện tập. Bạn sẽ xem điểm và giải thích sau khi nộp. Chưa muốn đăng ký? <Link href="/login" className="font-semibold text-primary-pressed underline">Làm thử không cần tài khoản</Link>.
        </aside>
        <section id="bo-bai" aria-labelledby="sets-heading" className="mt-8 scroll-mt-28 md:scroll-mt-6">
          <h2 id="sets-heading" className="mb-4 text-heading font-semibold">Bộ bài N3</h2>
          <Suspense fallback={<PracticeSetsSkeleton />}>
            <PracticeSets />
          </Suspense>
        </section>
      </main>
      <footer className="page-shell mx-auto max-w-6xl pb-8 text-detail text-text-muted">Tài liệu luyện tập bổ sung cho người học tiếng Nhật.</footer>
    </div>
  );
}
