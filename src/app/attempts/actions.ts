"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/practice/user";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type PracticeState = { error?: string };
export async function startAttempt(_: PracticeState, form: FormData): Promise<PracticeState> {
  const { client } = await requireUser();
  const set = String(form.get("set_id") ?? "");
  if (!uuid.test(set)) return { error: "Bộ bài không hợp lệ." };
  const { data, error } = await client.rpc("start_attempt", { p_set: set });
  if (error || typeof data !== "string") return { error: "Chưa bắt đầu được. Bộ bài có thể chưa đủ câu hỏi hoặc dịch vụ đang gián đoạn." };
  redirect(`/attempts/${data}`);
}
export async function saveDraft(attemptId: string, answers: Record<string, string>): Promise<PracticeState> {
  const { client } = await requireUser();
  if (!uuid.test(attemptId)) return { error: "Lượt làm không hợp lệ." };
  const entries = Object.entries(answers ?? {});
  if (entries.length > 100 || entries.some(([q, o]) => !uuid.test(q) || typeof o !== "string" || !uuid.test(o))) return { error: "Lựa chọn không hợp lệ." };
  const { error } = await client.rpc("save_attempt_draft", { p_attempt: attemptId, p_answers: Object.fromEntries(entries) });
  return error ? { error: "Chưa lưu được nháp." } : {};
}
export async function submitAttempt(_: PracticeState, form: FormData): Promise<PracticeState> {
  const { client } = await requireUser();
  const id = String(form.get("attempt_id") ?? "");
  if (!uuid.test(id)) return { error: "Lượt làm không hợp lệ." };
  const answers: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("q_")) {
      if (!uuid.test(key.slice(2)) || typeof value !== "string" || !uuid.test(value)) return { error: "Lựa chọn không hợp lệ." };
      answers[key.slice(2)] = value;
    }
  }
  const { error } = await client.rpc("submit_attempt", { p_attempt: id, p_answers: answers });
  if (error) return { error: "Chưa nộp được. Lựa chọn của bạn vẫn còn trên trang; hãy kiểm tra kết nối và thử lại." };
  redirect(`/attempts/${id}`);
}
