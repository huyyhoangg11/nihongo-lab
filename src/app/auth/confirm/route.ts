import { type NextRequest, NextResponse } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  if (hash && type === "email") {
    const client = await createSessionClient();
    const { error } = await client.auth.verifyOtp({ token_hash: hash, type: "email" });
    if (!error) return NextResponse.redirect(new URL("/history", request.url), { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.redirect(new URL("/login?message=confirm-error", request.url), { headers: { "Cache-Control": "no-store" } });
}
