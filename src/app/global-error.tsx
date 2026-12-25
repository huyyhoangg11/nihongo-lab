"use client";

// G6: lỗi ở chính layout gốc (error.tsx không bắt được). Tự chứa <html>/<body>, không phụ thuộc CSS của app.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="vi"><body style={{ fontFamily: "system-ui, sans-serif", background: "#FFFAF9", color: "#2A2224", margin: 0, display: "grid", placeItems: "center", minHeight: "100vh", padding: 24, textAlign: "center" }}>
    <main style={{ maxWidth: 440 }}>
      <h1>Có lỗi xảy ra</h1>
      <p>Nihongo Lab tạm thời không hiển thị được trang này. Hãy thử lại; nếu lỗi tiếp diễn, quay lại sau ít phút.</p>
      <button type="button" onClick={reset} style={{ font: "inherit", fontWeight: 600, border: 0, borderRadius: 12, background: "#C94652", color: "#fff", padding: "12px 20px", minHeight: 44 }}>Thử lại</button>
    </main>
  </body></html>;
}
