import type { Metadata } from "next";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Chính sách riêng tư" };

export default function PrivacyPage() {
  return <Shell title="Chính sách riêng tư">
    <p role="note" className="text-detail text-text-muted">Bản nháp của dự án; cần người phụ trách rà soát trước khi phát hành công khai.</p>
    <section aria-labelledby="p1" className="space-y-2"><h2 id="p1" className="text-heading font-semibold">Dữ liệu chúng tôi lưu</h2>
      <p>Email (khi đăng ký), lịch sử làm bài, tiến độ ôn tập, sổ lỗi sai và ghi chú cá nhân của bạn. Mỗi người chỉ đọc và ghi được dữ liệu của chính mình (Row Level Security trên Supabase).</p></section>
    <section aria-labelledby="p2" className="space-y-2"><h2 id="p2" className="text-heading font-semibold">Lưu trên trình duyệt</h2>
      <p>Cài đặt bật/tắt furigana được lưu cục bộ (localStorage) và không gửi lên máy chủ.</p></section>
    <section aria-labelledby="p3" className="space-y-2"><h2 id="p3" className="text-heading font-semibold">Dịch vụ bên thứ ba</h2>
      <p>Ứng dụng chạy trên Vercel và lưu dữ liệu tại Supabase. Khi bạn bấm “Hỏi AI”, nội dung câu hỏi và lựa chọn của bạn được gửi từ máy chủ tới Google Gemini (khóa API không bao giờ ở trình duyệt). Bản miễn phí của Google có thể dùng dữ liệu gửi đi để cải thiện sản phẩm của Google, vì vậy đừng nhập thông tin cá nhân. Khi bạn tải ảnh đề (“Chụp đề thành bộ đề”), ảnh được gửi từ máy chủ tới Google Gemini để đọc và không được lưu lại trên máy chủ của Nihongo Lab; chỉ nội dung câu hỏi bạn xác nhận mới được lưu thành bản nháp/bộ đề riêng tư của bạn. Chúng tôi lưu số lượt dùng AI (không lưu nội dung gửi đi) để áp hạn mức, và lưu kết quả AI riêng cho tài khoản của bạn để không tốn lượt khi hỏi lại.</p></section>
    <section aria-labelledby="p5" className="space-y-2"><h2 id="p5" className="text-heading font-semibold">Bộ đề riêng, chia sẻ và công khai</h2>
      <p>Bộ đề bạn tạo mặc định riêng tư. Nếu bạn bật chia sẻ bằng liên kết, ai có liên kết (đã đăng nhập) làm được bộ đề đó. Nếu bạn đề xuất công khai và được duyệt, nội dung bộ đề (không kèm email hay tên của bạn) hiển thị cho mọi người. Báo cáo của người dùng khác được lưu kèm mã tài khoản để chống lạm dụng.</p></section>
    <section aria-labelledby="p4" className="space-y-2"><h2 id="p4" className="text-heading font-semibold">Quyền của bạn</h2>
      <p>Bạn có thể yêu cầu xuất hoặc xóa dữ liệu tài khoản bằng cách liên hệ người vận hành dịch vụ.</p></section>
  </Shell>;
}
