import type { Metadata } from "next";
import Link from "next/link";
import { Shell } from "@/components/shell";
import { cardClass } from "@/components/study-ui";

export const metadata: Metadata = { title: "Nguồn và ghi công" };

const SOURCES = [
  { name: "Từ vựng JLPT N5–N1", by: "open-anki-jlpt-decks (MIT), gốc từ danh sách của tanos.co.uk (J. Waller)", license: "MIT cho bộ CSV; giấy phép gốc CC BY của tanos.co.uk chưa được xác minh trực tiếp", note: "Nghĩa tiếng Anh theo nguồn." },
  { name: "Kanji: âm đọc, nghĩa, số nét", by: "KANJIDIC2 — Electronic Dictionary Research and Development Group", license: "CC BY-SA 4.0", note: "Cấp N theo trường jlpt_new của kanji-data (MIT, gốc tanos.co.uk)." },
  { name: "Thứ tự nét Kanji", by: "KanjiVG — Ulrich Apel và cộng sự", license: "CC BY-SA 3.0", note: "Dữ liệu nét đã được cắt gọn để hiển thị; điều kiện chia sẻ tương tự áp dụng cho bản phái sinh." },
  { name: "Ngữ pháp N5–N4 và bộ luyện tập N3", by: "Do dự án Nihongo Lab tự biên soạn", license: "Thuộc dự án", note: "Chưa được giáo viên rà soát; hãy đối chiếu với giáo trình khi cần chắc chắn." },
];

export default function SourcesPage() {
  return <Shell title="Nguồn và ghi công">
    <p className="text-text-muted">Nihongo Lab dùng dữ liệu mở của cộng đồng. Cảm ơn các tác giả và người bảo trì dưới đây.</p>
    <ul aria-label="Nguồn dữ liệu" className="space-y-3">
      {SOURCES.map((s) => <li key={s.name} className={`${cardClass} p-5`}>
        <h2 className="text-heading font-semibold">{s.name}</h2>
        <p className="mt-1 text-detail">{s.by}</p>
        <p className="mt-1 text-detail"><span className="font-semibold">Giấy phép:</span> {s.license}</p>
        <p className="mt-1 text-caption text-text-muted">{s.note}</p>
      </li>)}
    </ul>
    <p className="text-caption text-text-muted">Phát hiện sai sót hoặc cần gỡ nội dung? Xem <Link className="underline" href="/privacy">chính sách riêng tư</Link> và <Link className="underline" href="/terms">điều khoản</Link> để biết cách liên hệ.</p>
  </Shell>;
}
