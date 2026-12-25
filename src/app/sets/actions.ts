"use server";
import { requireUser } from "@/lib/practice/user";
import { UUID } from "@/lib/study/data";

export type ActionResult<T = undefined> = ({ ok: true } & (T extends undefined ? object : { data: T })) | { ok: false; message: string };
type Question = { prompt: string; options: string[]; correct_index: number; explanation: string };

const MESSAGES: Record<string, string> = {
  INVALID_QUESTIONS: "Mỗi câu cần nội dung, 4 lựa chọn khác nhau (tối đa 80 ký tự), một đáp án và lời giải.",
  INVALID_TITLE: "Tên bộ đề cần từ 1 đến 200 ký tự.",
  DRAFT_NOT_FOUND: "Không tìm thấy bản nháp.",
  TOO_MANY_SETS: "Bạn đã có 50 bộ đề. Hãy lưu trữ bớt trước.",
  SET_NOT_FOUND: "Không tìm thấy bộ đề hoặc bạn không có quyền.",
  TRUST_TOO_LOW: "Cần đăng nhập bằng email và nộp ít nhất 3 lượt luyện tập trước khi đề xuất công khai.",
  INVALID_STATE: "Bộ đề này không ở trạng thái có thể thực hiện thao tác.",
  OWN_SET: "Bạn không thể báo cáo bộ đề của chính mình.",
  FORBIDDEN: "Bạn không có quyền thực hiện thao tác này.",
  NOTE_REQUIRED: "Hãy nhập lý do từ chối.",
};
const fail = (error: { message?: string } | null): { ok: false; message: string } => {
  const code = Object.keys(MESSAGES).find((k) => error?.message?.includes(k));
  return { ok: false, message: code ? MESSAGES[code] : "Chưa thực hiện được. Kiểm tra kết nối rồi thử lại." };
};
const bad = { ok: false as const, message: "Yêu cầu không hợp lệ." };

export async function updateDraft(id: string, topic: string, level: string, questions: Question[]): Promise<ActionResult> {
  if (!UUID.test(id) || typeof topic !== "string" || typeof level !== "string" || !Array.isArray(questions)) return bad;
  const { client } = await requireUser();
  const { error } = await client.rpc("update_ai_draft", { p_id: id, p_topic: topic.trim().slice(0, 60) || "Bản nháp", p_level: level, p_questions: questions });
  return error ? fail(error) : { ok: true };
}

export async function createSetFromDraft(id: string, title: string): Promise<ActionResult<string>> {
  if (!UUID.test(id) || typeof title !== "string") return bad;
  const { client } = await requireUser();
  const { data, error } = await client.rpc("create_private_set", { p_draft: id, p_title: title });
  return error || typeof data !== "string" ? fail(error) : { ok: true, data };
}

async function simple(name: string, args: Record<string, unknown>): Promise<ActionResult> {
  const { client } = await requireUser();
  const { error } = await client.rpc(name, args);
  return error ? fail(error) : { ok: true };
}
export async function setLinkSharing(id: string, on: boolean): Promise<ActionResult> { return UUID.test(id) ? simple("set_link_sharing", { p_set: id, p_on: !!on }) : bad; }
export async function archiveSet(id: string): Promise<ActionResult> { return UUID.test(id) ? simple("archive_my_set", { p_set: id }) : bad; }
export async function requestReview(id: string): Promise<ActionResult> { return UUID.test(id) ? simple("submit_for_review", { p_set: id }) : bad; }
export async function reportSet(id: string, reason: string): Promise<ActionResult> {
  return UUID.test(id) && typeof reason === "string" && reason.trim().length >= 3 ? simple("report_set", { p_set: id, p_reason: reason.trim().slice(0, 500) }) : { ok: false, message: "Hãy nhập lý do (ít nhất 3 ký tự)." };
}
export async function reviewSet(id: string, approve: boolean, note: string): Promise<ActionResult> {
  return UUID.test(id) && typeof note === "string" ? simple("review_set", { p_set: id, p_approve: !!approve, p_note: note.slice(0, 500) }) : bad;
}
export async function removeSet(id: string, note: string): Promise<ActionResult> {
  return UUID.test(id) && typeof note === "string" ? simple("moderate_remove", { p_set: id, p_note: note.slice(0, 500) }) : bad;
}
