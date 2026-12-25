"use server";
import { requireUser } from "@/lib/practice/user";
import { explainSubmittedQuestion, getProvider, type ExplainOutcome } from "@/lib/ai/core";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Hỏi AI giải thích một câu của lượt đã nộp. Khóa Gemini chỉ được đọc ở đây (server). */
export async function askAiExplain(attemptId: string, questionId: string): Promise<ExplainOutcome> {
  if (!uuid.test(attemptId) || !uuid.test(questionId)) return { ok: false, code: "invalid", message: "Yêu cầu không hợp lệ." };
  const { client } = await requireUser();
  return explainSubmittedQuestion(
    { rpc: async (name, args) => { const { data, error } = await client.rpc(name, args); return { data, error }; }, provider: () => getProvider() },
    { attemptId, questionId },
  );
}
