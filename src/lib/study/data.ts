import type { SupabaseClient } from "@supabase/supabase-js";
import { connection } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";

export const LEVELS = ["N5", "N4", "N3", "N2", "N1"] as const;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LevelOverview = { level: string; title: string; lesson_count: number; vocab_count: number; learned_count: number };
export type LessonRow = { id: string; position: number; title: string; description: string; practice_set_id: string | null; vocab_count: number; question_count: number; enrolled_count: number; learned_count: number };
export type VocabItem = { id: string; term: string; reading: string | null; meaning: string; enrolled: boolean; learned: boolean; box: number | null; due_on: string | null };
export type LessonDetail = { id: string; level: string; title: string; description: string; source: string; license: string; practice_set_id: string | null; question_count: number; items: VocabItem[] };
export type DueCard = { item_id: string; term: string; reading: string | null; meaning: string; box: number };
export type MistakeQuestion = { question_id: string; prompt: string; wrong_count: number; options: { id: string; content: string }[] };
export type MistakeAnswer = { correct: boolean; correct_option_id: string; explanation: string; resolved: boolean };
export type TodaySummary = { display_name: string; goal: number; done_today: number; due_cards: number; due_mistakes: number; open_mistakes: number; learned_total: number; streak: number; studied_today: boolean };
export type SearchHit = { item_id: string; lesson_id: string; level: string; lesson_title: string; term: string; reading: string | null; meaning: string };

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
