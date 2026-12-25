"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
const supported = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";

// H3: đọc to bằng giọng tiếng Nhật có sẵn của trình duyệt (không gửi dữ liệu ra ngoài). Ẩn nếu trình duyệt không hỗ trợ.
export function SpeakButton({ text, label }: { text: string; label?: string }) {
  const ok = useSyncExternalStore(noop, supported, () => false);
  if (!ok || !text.trim()) return null;
  const speak = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    u.rate = 0.9;
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("ja"));
    if (voice) u.voice = voice;
    synth.speak(u);
  };
  return <button type="button" onClick={speak} aria-label={label ?? `Nghe phát âm: ${text}`} title="Nghe phát âm"
    className="inline-grid size-9 shrink-0 place-items-center rounded-full border border-border bg-surface text-text-muted hover:bg-surface-2 focus-visible:outline-2">
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
  </button>;
}
