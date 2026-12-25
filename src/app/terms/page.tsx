import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Điều khoản sử dụng" };

export default function TermsPage() {
  return <Shell title="Điều khoản sử dụng">
    <p role="note" className="text-detail text-text-muted">Bản nháp của dự án; cần người phụ trách rà soát pháp lý trước khi phát hành công khai.</p>
    <section aria-labelledby="t1" className="space-y-2"><h2 id="t1" className="text-heading font-semibold">Mục đích</h2>
      <p>Nihongo Lab là công cụ tự học tiếng Nhật (JLPT N5–N1). Nội dung mang tính tham khảo, không bảo đảm kết quả kỳ thi.</p></section>
    <section aria-labelledby="t2" className="space-y-2"><h2 id="t2" className="text-heading font-semibold">Tài khoản và dữ liệu của bạn</h2>
      <p>Bạn chịu trách nhiệm giữ bí mật mật khẩu. Tài khoản làm thử (ẩn danh) có thể mất lịch sử nếu không nâng cấp thành tài khoản email.</p></section>
    <section aria-labelledby="t3" className="space-y-2"><h2 id="t3" className="text-heading font-semibold">Nội dung học</h2>
      <p>Dữ liệu từ nguồn mở giữ giấy phép của nguồn (xem <Link className="underline" href="/sources">Nguồn và ghi công</Link>). Không sao chép hàng loạt hoặc dùng hệ thống để gây quá tải.</p></section>
    <section aria-labelledby="t5" className="space-y-2"><h2 id="t5" className="text-heading font-semibold">Nội dung do người dùng tạo</h2>
      <p>Bạn chỉ tải ảnh đề hoặc đề xuất công khai nội dung mà bạn có quyền sử dụng, không vi phạm bản quyền của nhà xuất bản hay chứa thông tin cá nhân. Người kiểm duyệt có thể từ chối hoặc gỡ bộ đề; bộ đề nhận nhiều báo cáo sẽ tự động bị gỡ chờ xem xét. Nội dung cộng đồng không do Nihongo Lab biên soạn và có thể sai sót.</p></section>
    <section aria-labelledby="t4" className="space-y-2"><h2 id="t4" className="text-heading font-semibold">Giới hạn trách nhiệm</h2>
      <p>Dịch vụ cung cấp “như hiện có”, có thể gián đoạn hoặc có sai sót nội dung. Khi phát hiện lỗi, vui lòng báo cho người vận hành.</p></section>
  </Shell>;
}
