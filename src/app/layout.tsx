import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AiAssistant } from "@/components/ai-assistant";
import { FuriganaToggle } from "@/components/furigana";
import { Navigation } from "@/components/navigation";
import { RegisterServiceWorker } from "@/components/register-sw";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nihongo Lab | Luyện JLPT N3", template: "%s | Nihongo Lab" },
  description: "Luyện tiếng Nhật JLPT N3 qua các bộ câu hỏi ngữ pháp, từ vựng và đọc hiểu.",
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Nihongo Lab", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFAF9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('nl-furigana')==='off')document.documentElement.dataset.furigana='off'}catch(e){}" }} />
      </head>
      <body>
        <RegisterServiceWorker />
        <a className="skip-link" href="#noi-dung">Đến nội dung chính</a>
        <header className="site-header">
          <div className="site-header-inner">
            <Link href="/" className="brand" aria-label="Nihongo Lab — Trang chủ">
              <span className="brand-mark" aria-hidden="true" lang="ja">日</span>
              <span className="whitespace-nowrap">Nihongo Lab<span className="text-primary">.</span></span>
            </Link>
            <Suspense fallback={
              <div className="app-navigation navigation-loading" role="status" aria-label="Đang tải điều hướng">
                {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="skeleton" />)}
              </div>
            }>
              <Navigation />
            </Suspense>
            <div className="flex shrink-0 gap-2 md:flex-col"><FuriganaToggle /><AiAssistant /></div>
          </div>
        </header>
        <div id="noi-dung" tabIndex={-1} className="app-content">{children}
          <footer className="page-shell mx-auto w-full max-w-3xl pb-8 text-caption text-text-muted">
            <p className="mb-2">Tài liệu luyện tập bổ sung cho người học tiếng Nhật.</p>
            <nav aria-label="Thông tin pháp lý" className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-4">
              <Link className="underline" href="/sources">Nguồn và ghi công</Link>
              <Link className="underline" href="/terms">Điều khoản</Link>
              <Link className="underline" href="/privacy">Riêng tư</Link>
            </nav>
          </footer>
        </div>
      </body>
    </html>
  );
}
