import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";

export const LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ItemKind = "vocab" | "kanji" | "grammar";
export const KIND_LABEL: Record<ItemKind, { name: string; unit: string; list: string }> = {
  vocab: { name: "Từ vựng", unit: "từ", list: "Danh sách từ" },
  kanji: { name: "Kanji", unit: "chữ", list: "Danh sách Kanji" },
  grammar: { name: "Ngữ pháp", unit: "điểm", list: "Điểm ngữ pháp" },
};

export type LevelOverview = { level: string; title: string; lesson_count: number; vocab_count: number; kanji_count: number; grammar_count: number; learned_count: number };
export type LessonRow = { id: string; position: number; title: string; description: string; practice_set_id: string | null; kind: ItemKind | null; item_count: number; question_count: number; enrolled_count: number; learned_count: number };
export type KanjiContent = { character: string; meaning: string; on?: string[]; kun?: string[]; strokes?: number; grade?: number };
export type GrammarExample = { ja: string; reading?: string; vi: string };
export type GrammarContent = { pattern: string; meaning: string; connection?: string; notes?: string; examples?: GrammarExample[] };
export type LessonItem = { id: string; kind: ItemKind; term: string; reading: string | null; meaning: string; content: KanjiContent | GrammarContent | null; enrolled: boolean; learned: boolean; box: number | null; due_on: string | null; note: string | null };
export type LessonDetail = { id: string; level: string; title: string; description: string; source: string; license: string; practice_set_id: string | null; question_count: number; kind: ItemKind | null; items: LessonItem[] };
export type DueCard = { item_id: string; kind: ItemKind; term: string; reading: string | null; meaning: string; box: number; note: string | null };
export type MistakeQuestion = { question_id: string; prompt: string; wrong_count: number; options: { id: string; content: string }[] };
export type MistakeAnswer = { correct: boolean; correct_option_id: string; explanation: string; resolved: boolean };
export type TodaySummary = { display_name: string; goal: number; done_today: number; due_cards: number; due_mistakes: number; open_mistakes: number; learned_total: number; streak: number; studied_today: boolean };
export type SearchHit = { item_id: string; lesson_id: string; level: string; lesson_title: string; term: string; reading: string | null; meaning: string };
export type KanjiHit = { item_id: string; lesson_id: string; level: string; character: string; meaning: string; reading: string | null; strokes: number | null };
export type KanjiDetail = { item_id: string; character: string; meaning: string; on: string[]; kun: string[]; strokes: number | null; grade: number | null; level: string; lesson_id: string; lesson_title: string; source: string; license: string; paths: string[]; stroke_source: string | null; stroke_license: string | null; enrolled: boolean; learned: boolean; note: string | null };
export type ProgressCell = { level: string; title: string; kind: ItemKind; total: number; enrolled: number; learned: number; mastered: number };
export type SkillStat = { skill: string; answered: number; correct: number };
export type ProgressOverview = { levels: ProgressCell[]; skills: SkillStat[] };

// Gọi RPC trả jsonb; lỗi upstream chỉ lộ thông điệp chung, không lộ chi tiết cấu hình.
export async function rpcJson<T>(client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client.rpc(name, args).abortSignal(AbortSignal.timeout(10_000));
  if (error) {
    console.error(`RPC ${name} thất bại.`);
    throw new Error("Không tải được dữ liệu.");
  }
  return data as T;
}

// Trang học đọc được khi chưa đăng nhập; tiến độ chỉ có khi có phiên.
export async function studyClient() {
  await connection();
  const client = await createSessionClient();
  const { data } = await client.auth.getUser();
  return { client, user: data.user };
}
