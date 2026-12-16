import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { rpcJson, type SearchHit } from "@/lib/study/data";

export const metadata: Metadata = { title: "Tra cứu" };
type Search = Promise<Record<string, string | string[] | undefined>>;

function SearchForm({ q = "" }: { q?: string }) {
  return <form action="/search" method="get" role="search" className="flex flex-col gap-3 sm:flex-row">
    <label className="sr-only" htmlFor="q">Từ cần tìm</label>
    <input id="q" name="q" type="search" required maxLength={60} autoComplete="off" defaultValue={q} placeholder="Chữ Hán, kana hoặc nghĩa tiếng Anh" className="field !mt-0 min-h-11 flex-1" />
    <button className="button">Tìm</button>
  </form>;
}

async function SearchPanel({ searchParams }: { searchParams: Search }) {
  await connection();
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 60);
  return <>
    <SearchForm q={q} />
    <Results q={q} />
  </>;
}

async function Results({ q }: { q: string }) {
  if (!q) return <Empty title="Nhập từ cần tìm">Gõ chữ Hán, kana hoặc nghĩa tiếng Anh, ví dụ “学校”, “がっこう” hoặc “school”.</Empty>;
  let hits: SearchHit[];
  try {
    hits = await rpcJson<SearchHit[]>(createPublicSupabaseClient(), "search_vocab", { p_query: q, p_limit: 30 });
  } catch {
    return <LoadError href={`/search?q=${encodeURIComponent(q)}`} title="Chưa tra cứu được" />;
  }
  if (!hits.length) return <Empty title={`Không thấy “${q}”`}>Thử viết kana, chữ Hán khác hoặc từ ngắn hơn. Nghĩa hiện được lưu bằng tiếng Anh.</Empty>;
  return <section aria-label="Kết quả tra cứu">
    <p role="status" className="mb-3 text-detail text-text-muted">{hits.length >= 30 ? "30 kết quả đầu tiên" : `${hits.length} kết quả`} cho “{q}”</p>
    <ul className={`${cardClass} divide-y divide-border overflow-hidden`}>
      {hits.map((h) => <li key={h.item_id}>
        <Link className="group flex min-h-[76px] items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2" href={`/lessons/${h.lesson_id}`}>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span lang="ja" className="break-words font-ja text-heading font-semibold">{h.term}</span>
              {h.reading && <span lang="ja" className="font-ja text-text-muted">{h.reading}</span>}
              <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-caption font-semibold text-primary-pressed">{h.level}</span>
            </span>
            <span className="mt-1 block break-words text-detail text-text-muted">{h.meaning}</span>
          </span>
          <span aria-hidden="true" className="text-xl text-text-muted transition-transform group-hover:translate-x-0.5">›</span>
        </Link>
      </li>)}
    </ul>
  </section>;
}

export default function SearchPage({ searchParams }: { searchParams: Search }) {
  return <Shell title="Tra cứu">
    <Suspense fallback={<><SearchForm /><ListSkeleton rows={4} label="Đang tra cứu…" /></>}><SearchPanel searchParams={searchParams} /></Suspense>
  </Shell>;
}
