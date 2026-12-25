"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MAX = 4 * 1024 * 1024;

export function OcrForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("image");
    if (!(file instanceof File) || file.size === 0) return setError("Hãy chọn một ảnh.");
    if (file.size > MAX) return setError("Ảnh quá lớn (tối đa 4 MB). Hãy chụp lại hoặc giảm độ phân giải.");
    setError(null); setPending(true);
    try {
      const res = await fetch("/api/ocr", { method: "POST", body: form });
      const body = (await res.json().catch(() => ({}))) as { draft_id?: string; message?: string };
      if (res.ok && body.draft_id) { router.push(`/drafts/${body.draft_id}`); return; }
      if (res.status === 401) { router.push("/login"); return; }
      setError(body.message ?? "Chưa xử lý được ảnh. Thử lại sau.");
    } catch { setError("Chưa kết nối được. Kiểm tra mạng rồi thử lại."); }
    setPending(false);
  }
  return <form onSubmit={submit} className="space-y-4" aria-busy={pending}>
    <div><label htmlFor="ocr-image" className="block font-semibold">Ảnh đề (JPEG, PNG hoặc WebP, tối đa 4 MB)</label>
      <input id="ocr-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" required className="mt-1 block w-full text-detail" /></div>
    <div><label htmlFor="ocr-level" className="block font-semibold">Cấp độ</label>
      <select id="ocr-level" name="level" defaultValue="N3" className="mt-1 rounded-control border border-border bg-surface px-3 py-2">{["N5", "N4", "N3", "N2", "N1"].map((l) => <option key={l}>{l}</option>)}</select></div>
    <button type="submit" className="button" aria-disabled={pending}>{pending ? "Đang đọc ảnh…" : "Đọc ảnh và tạo bản nháp"}</button>
    <div aria-live="polite">
      {pending && <p role="status" className="text-detail text-text-muted">AI đang đọc ảnh, có thể mất vài chục giây…</p>}
      {!pending && error && <p role="alert" className="text-detail">{error}</p>}
    </div>
  </form>;
}
