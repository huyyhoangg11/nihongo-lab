"use server";
import { requireUser } from "@/lib/practice/user";
import { UUID } from "@/lib/study/data";

export type NoteState = { ok?: boolean; hasNote?: boolean; message?: string; error?: string };

// Ghi chú riêng của người học cho một mục học; nội dung rỗng nghĩa là xóa.
export async function saveNote(_: NoteState, form: FormData): Promise<NoteState> {
  const { client } = await requireUser();
  const id = String(form.get("item_id") ?? "");
  const body = String(form.get("body") ?? "").trim();
  if (!UUID.test(id)) return { error: "Mục học không hợp lệ." };
  if (body.length > 2000) return { error: "Ghi chú tối đa 2000 ký tự." };
  const { error } = await client.rpc("save_item_note", { p_item: id, p_body: body });
  if (error) return { error: "Chưa lưu được ghi chú. Hãy kiểm tra kết nối và thử lại." };
  return { ok: true, hasNote: body !== "", message: body ? "Đã lưu ghi chú." : "Đã xóa ghi chú." };
}
