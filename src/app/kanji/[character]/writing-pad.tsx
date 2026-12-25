"use client";
import { useEffect, useRef, useState } from "react";
import { cardClass } from "@/components/study-ui";

type Point = { x: number; y: number };

// H3: khung tập viết bằng chuột/bút/cảm ứng. Không chấm điểm hình dạng; chỉ đếm số nét so với chuẩn.
export function WritingPad({ character, strokes }: { character: string; strokes: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<Point[] | null>(null);
  const [lines, setLines] = useState<Point[][]>([]);
  const [guide, setGuide] = useState(true);

  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const style = getComputedStyle(c);
    ctx.clearRect(0, 0, c.width, c.height);
    if (guide) { ctx.fillStyle = style.getPropertyValue("--border") || "#ddd"; ctx.font = `${c.width * 0.8}px "Noto Sans JP", "Hiragino Sans", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(character, c.width / 2, c.height / 2 + c.height * 0.04); }
    ctx.strokeStyle = style.color; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const line of lines) { ctx.beginPath(); line.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); if (line.length === 1) ctx.lineTo(line[0].x + 0.1, line[0].y); ctx.stroke(); }
  }, [lines, guide, character]);

  const at = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = [at(e)]; setLines((l) => [...l, drawing.current!]); };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => { if (!drawing.current) return; drawing.current = [...drawing.current, at(e)]; const cur = drawing.current; setLines((l) => [...l.slice(0, -1), cur]); };
  const up = () => { drawing.current = null; };
  const n = lines.length;
  return <div className={`${cardClass} mx-auto w-full max-w-xs space-y-3 p-4`}>
    <canvas ref={canvas} width={360} height={360} role="img" aria-label={`Khung tập viết chữ ${character}. Cần chuột, bút hoặc màn hình cảm ứng để vẽ; bạn đã vẽ ${n} nét.`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ touchAction: "none" }}
      className="aspect-square w-full cursor-crosshair rounded-control border border-dashed border-border bg-surface-2/50 text-text" />
    <p role="status" className="text-center text-detail font-semibold tabular-nums">Bạn đã vẽ {n} nét{strokes ? ` / chuẩn ${strokes} nét` : ""}{strokes && n > 0 ? (n === strokes ? " ✓" : " — số nét chưa khớp") : ""}</p>
    <div role="group" aria-label="Điều khiển khung tập viết" className="flex flex-wrap justify-center gap-2">
      <button type="button" className="button quiz-cancel" disabled={n === 0} onClick={() => setLines((l) => l.slice(0, -1))}>Hoàn tác nét</button>
      <button type="button" className="button quiz-cancel" disabled={n === 0} onClick={() => setLines([])}>Xóa hết</button>
      <button type="button" className="button quiz-cancel" aria-pressed={guide} onClick={() => setGuide((g) => !g)}>Chữ mẫu: {guide ? "Bật" : "Tắt"}</button>
    </div>
    <p className="text-center text-caption text-text-muted">Tự đối chiếu với thứ tự nét ở trên; khung này không chấm hình dạng.</p>
  </div>;
}
