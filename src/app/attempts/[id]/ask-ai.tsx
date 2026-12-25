"use client";

import { useState, useTransition } from "react";
import type { ExplainOutcome } from "@/lib/ai/core";
import { askAiExplain } from "../ai-actions";

export function AskAi({ attemptId, questionId }: { attemptId: string; questionId: string }) {
  const [outcome, setOutcome] = useState<ExplainOutcome | null>(null);
  const [pending, start] = useTransition();
  const ask = () => start(async () => {
    try { setOutcome(await askAiExplain(attemptId, questionId)); }
    catch { setOutcome({ ok: false, code: "unavailable", message: "Chưa kết nối được. Kiểm tra mạng rồi thử lại." }); }
  });
  return <section aria-labelledby="ai-title" className="space-y-3 rounded-control border border-border p-4">
    <h3 id="ai-title" className="font-semibold">Hỏi AI</h3>
    <p className="text-caption text-text-muted">Nội dung câu hỏi và lựa chọn của bạn được gửi tới Google Gemini để giải thích. Bản miễn phí của Google có thể dùng dữ liệu này để cải thiện sản phẩm; đừng nhập thông tin cá nhân. AI có thể sai, hãy đối chiếu với giáo trình.</p>
    <button type="button" className="button quiz-cancel" aria-disabled={pending} onClick={() => { if (!pending) ask(); }}>
      {pending ? "Đang hỏi AI…" : outcome?.ok ? "Hỏi lại" : "Hỏi AI giải thích"}
    </button>
    <div aria-live="polite" className="space-y-3">
      {pending && <p role="status" className="text-detail text-text-muted">AI đang soạn lời giải…</p>}
      {!pending && outcome && !outcome.ok && <p role="alert" className="text-detail text-text">{outcome.message}</p>}
      {!pending && outcome?.ok && <div data-testid="ai-answer" className="space-y-3 text-detail">
        <p className="text-caption font-semibold text-text-muted">Do AI tạo{outcome.cached ? " (đã lưu, không tốn lượt)" : ""}</p>
        <div><p className="font-semibold">Vì sao đáp án đúng</p><p className="whitespace-pre-line break-words">{outcome.data.why_correct}</p></div>
        {outcome.data.why_chosen_wrong && <div><p className="font-semibold">Vì sao lựa chọn của bạn chưa đúng</p><p className="whitespace-pre-line break-words">{outcome.data.why_chosen_wrong}</p></div>}
        <div><p className="font-semibold">Điểm cần nhớ</p><p className="whitespace-pre-line break-words">{outcome.data.key_point}</p></div>
        {outcome.data.example_ja && <div><p className="font-semibold">Ví dụ</p><p lang="ja" className="break-words">{outcome.data.example_ja}</p><p className="break-words text-text-muted">{outcome.data.example_vi}</p></div>}
      </div>}
    </div>
  </section>;
}
