"use server";
import { requireUser } from "@/lib/practice/user";
import { UUID, type MistakeAnswer } from "@/lib/study/data";

export type AnswerResult = ({ ok: true } & MistakeAnswer) | { ok: false; error: string };

export async function answerMistake(questionId: string, optionId: string): Promise<AnswerResult> {
  const { client } = await requireUser();
  if (!UUID.test(questionId) || !UUID.test(optionId)) return { ok: false, error: "Lựa chọn không hợp lệ." };
  const { data, error } = await client.rpc("answer_mistake", { p_question: questionId, p_option: optionId });
  if (error || !data) return { ok: false, error: "Chưa ghi nhận được câu trả lời. Hãy kiểm tra kết nối và thử lại." };
  return { ok: true, ...(data as MistakeAnswer) };
}
