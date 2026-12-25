"use server";
import { requireUser } from "@/lib/practice/user";
import { UUID } from "@/lib/study/data";

export type RateResult = { ok: true } | { ok: false; error: string };

export async function rateCard(itemId: string, rating: string): Promise<RateResult> {
  const { client } = await requireUser();
  if (!UUID.test(itemId) || !["again", "good", "easy"].includes(rating)) return { ok: false, error: "Đánh giá không hợp lệ." };
  const { error } = await client.rpc("review_card", { p_item: itemId, p_rating: rating });
  if (error) return { ok: false, error: "Chưa lưu được kết quả. Hãy kiểm tra kết nối và thử lại." };
  return { ok: true };
}
