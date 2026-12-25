"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { archiveSet, removeSet, reportSet, requestReview, reviewSet, setLinkSharing, type ActionResult } from "@/app/sets/actions";

function useAction() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (work: () => Promise<ActionResult>, done?: string) => { if (pending) return; start(async () => {
    setMessage(null);
    try { const r = await work(); if (r.ok) { if (done) setMessage(done); router.refresh(); } else setMessage(r.message); }
    catch { setMessage("Chưa kết nối được. Kiểm tra mạng rồi thử lại."); }
  }); };
  return { message, pending, run };
}
const Message = ({ text }: { text: string | null }) => <div aria-live="polite">{text && <p role="status" className="text-detail">{text}</p>}</div>;

export type MySet = { id: string; title: string; level: string; source: string; link_shared: boolean; visibility: string; moderation: string; moderation_note: string; question_count: number };
const MODERATION: Record<string, string> = { none: "Riêng tư", pending: "Đang chờ duyệt", approved: "Đã công khai", rejected: "Bị từ chối", removed: "Đã bị gỡ" };

export function MySetControls({ set, unlocked }: { set: MySet; unlocked: boolean }) {
  const { message, pending, run } = useAction();
  const [copied, setCopied] = useState(false);
  const link = () => `${window.location.origin}/sets/${set.id}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link()); setCopied(true); } catch { setCopied(false); } };
  return <div className="space-y-2">
    <p className="text-detail text-text-muted">{set.level} · {set.question_count} câu · {set.source === "ocr" ? "Từ ảnh" : "Do AI soạn"} · <span className="font-semibold">{MODERATION[set.moderation] ?? set.moderation}</span></p>
    {set.moderation_note && <p className="text-detail">Ghi chú kiểm duyệt: {set.moderation_note}</p>}
    <div className="flex flex-wrap gap-2">
      {set.moderation !== "removed" && <button type="button" className="button quiz-cancel" aria-pressed={set.link_shared} aria-disabled={pending}
        onClick={() => run(() => setLinkSharing(set.id, !set.link_shared))}>{set.link_shared ? "Tắt chia sẻ link" : "Chia sẻ bằng link"}</button>}
      {set.link_shared && <button type="button" className="button quiz-cancel" onClick={copy}>{copied ? "Đã chép link" : "Chép link"}</button>}
      {["none", "rejected"].includes(set.moderation) && <button type="button" className="button quiz-cancel" aria-disabled={pending || !unlocked} title={unlocked ? undefined : "Cần 3 lượt luyện tập đã nộp và tài khoản email"}
        onClick={() => { if (unlocked) run(() => requestReview(set.id), "Đã gửi đề xuất công khai, chờ kiểm duyệt."); }}>Đề xuất công khai</button>}
      <button type="button" className="button quiz-cancel" aria-disabled={pending} onClick={() => { if (window.confirm(`Lưu trữ bộ “${set.title}”? Lịch sử làm bài vẫn được giữ.`)) run(() => archiveSet(set.id)); }}>Lưu trữ</button>
    </div>
    {!unlocked && ["none", "rejected"].includes(set.moderation) && <p className="text-caption text-text-muted">Đề xuất công khai mở khi bạn có tài khoản email và đã nộp ít nhất 3 lượt luyện tập.</p>}
    <Message text={message} />
  </div>;
}

export function ReportForm({ id }: { id: string }) {
  const { message, pending, run } = useAction();
  const [reason, setReason] = useState("");
  return <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); run(() => reportSet(id, reason), "Cảm ơn bạn, báo cáo đã được ghi nhận."); }}>
    <label className="block text-detail font-semibold" htmlFor="report-reason">Báo cáo bộ đề này</label>
    <textarea id="report-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ví dụ: sai đáp án, vi phạm bản quyền, nội dung không phù hợp" className="w-full rounded-control border border-border bg-surface px-3 py-2" />
    <button type="submit" className="button quiz-cancel" aria-disabled={pending}>Gửi báo cáo</button>
    <Message text={message} />
  </form>;
}

export function ModerationControls({ id }: { id: string }) {
  const { message, pending, run } = useAction();
  const [note, setNote] = useState("");
  return <div className="space-y-2">
    <label className="block text-detail font-semibold" htmlFor={`note-${id}`}>Ghi chú (bắt buộc khi từ chối hoặc gỡ)</label>
    <input id={`note-${id}`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className="w-full rounded-control border border-border bg-surface px-3 py-2" />
    <div className="flex flex-wrap gap-2">
      <button type="button" className="button" aria-disabled={pending} onClick={() => run(() => reviewSet(id, true, note))}>Duyệt công khai</button>
      <button type="button" className="button quiz-cancel" aria-disabled={pending} onClick={() => run(() => reviewSet(id, false, note))}>Từ chối</button>
      <button type="button" className="button quiz-cancel" aria-disabled={pending} onClick={() => run(() => removeSet(id, note))}>Gỡ bài</button>
    </div>
    <Message text={message} />
  </div>;
}
