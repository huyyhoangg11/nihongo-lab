"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-xl space-y-4 p-8"><h1 className="text-2xl font-bold">Tạm thời không tải được trang</h1><p>Kiểm tra kết nối rồi thử lại. Nếu lỗi tiếp diễn, vui lòng quay lại sau.</p><button className="button" onClick={reset}>Thử lại</button></main>;
}
