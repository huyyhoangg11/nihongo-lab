import { connection } from "next/server";
import { readPublishedN3Sets } from "@/lib/practice-sets/read";

export async function GET() {
  await connection();
  const headers = { "Cache-Control": "no-store" };
  try {
    const data = await readPublishedN3Sets();
    return Response.json({ data }, { headers });
  } catch {
    return Response.json(
      { error: "Không thể tải danh sách bộ bài. Vui lòng thử lại." },
      { status: 500, headers },
    );
  }
}
