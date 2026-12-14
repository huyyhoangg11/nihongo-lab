import { type NextRequest, NextResponse } from "next/server";
import { createSessionClient } from "@/lib/supabase/server";

// Chỉ nhận các loại OTP đã định; đích chuyển hướng cố định, không đọc từ query.
const destinations = { email: "/history", signup: "/history", email_change: "/history", recovery: "/login/reset" } as const;
type OtpType = keyof typeof destinations;

// Location tương đối giữ nguyên host mà trình duyệt đã dùng, nên cookie phiên vừa đặt luôn được gửi lại.
const redirectTo = (path: string) => new NextResponse(null, { status: 307, headers: { Location: path, "Cache-Control": "no-store" } });

export async function GET(request: NextRequest) {
  const hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as OtpType | null;
  if (hash && type && Object.hasOwn(destinations, type)) {
    const client = await createSessionClient();
    const { error } = await client.auth.verifyOtp({ token_hash: hash, type });
    if (!error) return redirectTo(destinations[type]);
  }
  return redirectTo("/login?message=confirm-error");
}
