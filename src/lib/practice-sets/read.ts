import { createPublicSupabaseClient } from "@/lib/supabase/public";

export async function readPublishedN3Sets() {
  const supabase = createPublicSupabaseClient();
  const { data, error } = await supabase
    .rpc("list_practice_sets")
    .abortSignal(AbortSignal.timeout(10_000));

  if (error) {
    // Không log URL/key hay chi tiết lỗi upstream có thể chứa cấu hình.
    console.error("Không đọc được danh sách bộ N3.");
    throw new Error("Không thể tải danh sách bộ bài.");
  }
  return (data ?? []) as { id: string; title: string; description: string; level: string; status: string; question_count: number; ready: boolean }[];
}
