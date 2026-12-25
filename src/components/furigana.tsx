"use client";
import { useSyncExternalStore } from "react";

const KEY = "nl-furigana";
const EVENT = "nl-furigana-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener("storage", onChange); };
}
const isOn = () => document.documentElement.dataset.furigana !== "off";

// Bật/tắt furigana toàn app: thuộc tính trên <html> (CSS ẩn <rt>), nhớ ở localStorage của trình duyệt.
export function FuriganaToggle() {
  const on = useSyncExternalStore(subscribe, isOn, () => true);
  function toggle() {
    const next = !on;
    document.documentElement.dataset.furigana = next ? "on" : "off";
    try { localStorage.setItem(KEY, next ? "on" : "off"); } catch { /* chế độ riêng tư: chỉ áp dụng trong phiên */ }
    window.dispatchEvent(new Event(EVENT));
  }
  return <button type="button" aria-pressed={on} onClick={toggle} title="Bật/tắt chú âm kana trên chữ Hán"
    className="furigana-toggle inline-flex min-h-11 items-center gap-2 rounded-control border border-border bg-surface px-3 text-detail font-semibold text-text hover:bg-surface-2">
    <span aria-hidden="true" lang="ja" className="grid size-6 place-items-center rounded-full bg-primary-tint text-caption text-primary-pressed">ふ</span>
    <span className="whitespace-nowrap"><span className="sr-only md:not-sr-only">Furigana: </span>{on ? "Bật" : "Tắt"}</span>
  </button>;
}
