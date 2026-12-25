import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Shell } from "@/components/shell";
import { Empty, ListSkeleton, LoadError, cardClass } from "@/components/study-ui";
import { createPublicSupabaseClient } from "@/lib/supabase/public";
import { rpcJson, type KanjiHit, type SearchHit } from "@/lib/study/data";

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
  if (!q) return <Empty title="Nhập từ cần tìm">Gõ chữ Hán, kana hoặc nghĩa tiếng Anh, ví dụ “学校”, “がっこう” hoặc “school”. Kết quả gồm cả từ vựng và Kanji.</Empty>;
  let hits: SearchHit[], kanji: KanjiHit[];
  try {
    const client = createPublicSupabaseClient();
    [hits, kanji] = await Promise.all([
      rpcJson<SearchHit[]>(client, "search_vocab", { p_query: q, p_limit: 30 }),
      rpcJson<KanjiHit[]>(client, "search_kanji", { p_query: q, p_limit: 12 }),
    ]);
  } catch {
    return <LoadError href={`/search?q=${encodeURIComponent(q)}`} title="Chưa tra cứu được" />;
  }
  if (!hits.length && !kanji.length) return <Empty title={`Không thấy “${q}”`}>Thử viết kana, chữ Hán khác hoặc từ ngắn hơn. Nghĩa hiện được lưu bằng tiếng Anh.</Empty>;
  const link = "group flex min-h-[76px] items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-surface-2 focus-visible:bg-surface-2";
  const chevron = <span aria-hidden="true" className="text-xl text-text-muted transition-transform group-hover:translate-x-0.5">›</span>;
  return <div className="space-y-6">
    {kanji.length > 0 && <section aria-labelledby="kanji-results">
      <h2 id="kanji-results" className="mb-3 text-heading font-semibold">Kanji</h2>
      <ul aria-label="Kết quả Kanji" className={`${cardClass} divide-y divide-border overflow-hidden`}>
        {kanji.map((k) => <li key={k.item_id}>
          <Link className={link} href={`/kanji/${encodeURIComponent(k.character)}`}>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span lang="ja" className="font-ja text-title font-semibold">{k.character}</span>
                {k.reading && <span lang="ja" className="break-words font-ja text-detail">{k.reading}</span>}
                <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-caption font-semibold text-primary-pressed">{k.level}</span>
              </span>
              <span className="mt-1 block break-words text-detail text-text-muted">{k.meaning}{k.strokes ? ` · ${k.strokes} nét` : ""}</span>
            </span>
            {chevron}
          </Link>
        </li>)}
      </ul>
    </section>}
    {hits.length > 0 && <section aria-label="Kết quả tra cứu">
      <p role="status" className="mb-3 text-detail text-text-muted">{hits.length >= 30 ? "30 từ vựng đầu tiên" : `${hits.length} từ vựng`} cho “{q}”</p>
      <ul aria-label="Kết quả từ vựng" className={`${cardClass} divide-y divide-border overflow-hidden`}>
        {hits.map((h) => <li key={h.item_id}>
          <Link className={link} href={`/lessons/${h.lesson_id}`}>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span lang="ja" className="break-words font-ja text-heading font-semibold">{h.term}</span>
                {h.reading && <span lang="ja" className="font-ja text-text-muted">{h.reading}</span>}
                <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-caption font-semibold text-primary-pressed">{h.level}</span>
              </span>
              <span className="mt-1 block break-words text-detail text-text-muted">{h.meaning}</span>
            </span>
            {chevron}
          </Link>
        </li>)}
      </ul>
    </section>}
  </div>;
}

export default function SearchPage({ searchParams }: { searchParams: Search }) {
  return <Shell title="Tra cứu">
    <Suspense fallback={<><SearchForm /><ListSkeleton rows={4} label="Đang tra cứu…" /></>}><SearchPanel searchParams={searchParams} /></Suspense>
  </Shell>;
}
