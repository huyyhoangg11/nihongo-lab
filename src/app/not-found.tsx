import Link from "next/link";
import { Shell } from "@/components/shell";

export default function NotFound() {
  return <Shell title="Không tìm thấy trang">
    <p role="status" className="text-text-muted">Đường dẫn này không tồn tại hoặc nội dung đã được gỡ.</p>
    <Link className="button inline-flex" href="/study">Về trang Học</Link>
  </Shell>;
}
