import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { OcrForm } from "@/components/ocr-form";
import { cardClass } from "@/components/study-ui";

export const metadata: Metadata = { title: "Chụp đề thành bộ đề" };

export default function OcrPage() {
  return <Shell title="Chụp đề thành bộ đề">
    <p className="-mt-2 text-text-muted">Chụp trang đề trắc nghiệm, AI sẽ đọc thành bản nháp để bạn sửa rồi lưu thành bộ đề riêng tư.</p>
    <section aria-labelledby="ocr-notes" className={`${cardClass} space-y-2 p-5 text-detail`}>
      <h2 id="ocr-notes" className="font-semibold">Trước khi tải ảnh</h2>
      <ul className="list-disc space-y-1 pl-5 text-text-muted">
        <li>Ảnh được gửi tới Google Gemini để đọc. Bản miễn phí của Google có thể dùng dữ liệu này để cải thiện sản phẩm; đừng chụp thông tin cá nhân (tên, số điện thoại, địa chỉ).</li>
        <li>Chỉ tải đề mà bạn có quyền sử dụng; tôn trọng bản quyền của nhà xuất bản. Bộ đề tạo ra mặc định là riêng tư.</li>
        <li>Ảnh chỉ được xử lý tạm thời và không được lưu trên máy chủ của Nihongo Lab. Đáp án do AI đọc/đoán có thể sai: hãy kiểm tra ở bước tiếp theo.</li>
      </ul>
    </section>
    <OcrForm />
    <p className="text-detail text-text-muted">Xem <Link className="font-semibold text-primary-pressed underline" href="/my-sets">bộ đề của bạn</Link>.</p>
  </Shell>;
}
