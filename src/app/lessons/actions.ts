"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/practice/user";
import { UUID } from "@/lib/study/data";

export type EnrollState = { error?: string };

export async function enrollLesson(_: EnrollState, form: FormData): Promise<EnrollState> {
  const { client } = await requireUser();
  const id = String(form.get("lesson_id") ?? "");
  if (!UUID.test(id)) return { error: "Bài học không hợp lệ." };
  const { data, error } = await client.rpc("enroll_lesson", { p_lesson: id });
  if (error || typeof data !== "number") return { error: "Chưa thêm được thẻ. Hãy kiểm tra kết nối và thử lại." };
  redirect(`/lessons/${id}?added=${data}`);
}
