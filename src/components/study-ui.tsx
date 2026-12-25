import Link from "next/link";

export const cardClass = "rounded-[var(--radius-card)] border border-border bg-surface shadow-card";

export function LoadError({ href, title = "Chưa tải được nội dung" }: { href: string; title?: string }) {
  return <section role="alert" className={`${cardClass} p-6`}>
    <p className="font-medium">{title}</p>
    <p className="mt-1 text-detail text-text-muted">Kiểm tra kết nối rồi thử lại.</p>
    <Link className="button mt-4 inline-flex" href={href}>Thử tải lại</Link>
  </section>;
}

export function Empty({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return <section role="status" className={`${cardClass} px-6 py-10 text-center`}>
    <h2 className="text-heading font-semibold">{title}</h2>
    {children && <p className="mx-auto mt-2 max-w-md text-text-muted">{children}</p>}
    {action && <div className="mt-5">{action}</div>}
  </section>;
}

export function ListSkeleton({ rows = 5, label = "Đang tải…" }: { rows?: number; label?: string }) {
  return <div role="status" aria-label={label} className="space-y-3">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true" className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface shadow-card">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="p-5"><div className="skeleton h-6 w-1/2 rounded-control" /><div className="skeleton mt-3 h-4 w-3/4 rounded-control" /></div>)}
    </div>
  </div>;
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return <progress className="quiz-progress" value={Math.min(value, max)} max={Math.max(max, 1)} aria-label={label} />;
}
