export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="page-shell mx-auto w-full max-w-3xl space-y-6 py-8 sm:py-12">
    <h1 className="page-title">{title}</h1>{children}
  </main>;
}
