"use server";
import { requireUser } from "@/lib/practice/user";
import { correctWriting, generateDraft, getProvider, type AiDeps, type DraftQuestion, type TaskOutcome, type WritingFeedback } from "@/lib/ai/core";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type AiDraft = { id: string; level: string; topic: string; questions: DraftQuestion[]; created_at: string };

async function deps(): Promise<AiDeps & { client: Awaited<ReturnType<typeof requireUser>>["client"] }> {
  const { client } = await requireUser();
  return { client, rpc: async (name, args) => { const { data, error } = await client.rpc(name, args); return { data, error }; }, provider: () => getProvider() };
}

/** E6: sửa câu viết tiếng Nhật. */
export async function askAiWriting(text: string): Promise<TaskOutcome<WritingFeedback>> {
  if (typeof text !== "string") return { ok: false, code: "invalid", message: "Yêu cầu không hợp lệ." };
  return correctWriting(await deps(), text);
}

/** E4: tạo câu luyện thêm, chỉ lưu thành bản nháp riêng của người dùng. */
export async function askAiGenerate(level: string, topic: string) {
  if (typeof level !== "string" || typeof topic !== "string") return { ok: false as const, code: "invalid" as const, message: "Yêu cầu không hợp lệ." };
  return generateDraft(await deps(), { level, topic });
}

export async function listAiDrafts(): Promise<AiDraft[] | null> {
  const { client } = await requireUser();
  const { data, error } = await client.rpc("list_ai_drafts");
  return error || !Array.isArray(data) ? null : (data as AiDraft[]);
}

export async function deleteAiDraft(id: string): Promise<boolean> {
  if (!uuid.test(id)) return false;
  const { client } = await requireUser();
  const { error } = await client.rpc("delete_ai_draft", { p_id: id });
  return !error;
}
