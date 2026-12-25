import { NextResponse, type NextRequest } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";
import { getProvider, ocrToDraft, OCR_MAX_BYTES } from "@/lib/ai/core";

// F2: nhận ảnh đề, kiểm tra phía server, xử lý trong bộ nhớ (không lưu ảnh), trả id bản nháp.
export const maxDuration = 60;
const json = (body: Record<string, unknown>, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  // Chặn gửi chéo trang: cookie phiên không đủ nếu Origin khác máy chủ.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return json({ message: "Yêu cầu không hợp lệ." }, 403);
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > OCR_MAX_BYTES + 64 * 1024) return json({ message: "Ảnh quá lớn (tối đa 4 MB). Hãy chụp lại hoặc giảm độ phân giải." }, 413);

  const client = await createSessionClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) return json({ message: "Hãy đăng nhập để dùng tính năng này." }, 401);

  let form: FormData;
  try { form = await request.formData(); } catch { return json({ message: "Không đọc được tệp tải lên." }, 400); }
  const file = form.get("image");
  if (!(file instanceof File)) return json({ message: "Chưa chọn ảnh." }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());

  const outcome = await ocrToDraft(
    { rpc: async (name, args) => { const { data, error } = await client.rpc(name, args); return { data, error }; }, provider: () => getProvider() },
    { bytes, level: String(form.get("level") ?? "") },
  );
  if (outcome.ok) return json({ draft_id: outcome.data.draft_id, count: outcome.data.questions.length }, 200);
  return json({ message: outcome.message }, outcome.code === "invalid" ? 400 : outcome.code === "limited" ? 429 : 502);
}
