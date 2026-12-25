import { NextResponse } from "next/server";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

// G8: điểm kiểm tra cho giám sát (UptimeRobot, Vercel checks…). Không lộ cấu hình hay dữ liệu.
export async function GET() {
  let db = false;
  try {
    const { error } = await createPublicSupabaseClient().rpc("list_practice_sets").abortSignal(AbortSignal.timeout(4000));
    db = !error;
  } catch { db = false; }
  return NextResponse.json({ status: db ? "ok" : "degraded", db }, { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
