import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Navigation } from "@/components/navigation";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nihongo Lab | Luyện JLPT N3", template: "%s | Nihongo Lab" },
  description: "Luyện tiếng Nhật JLPT N3 qua các bộ câu hỏi ngữ pháp, từ vựng và đọc hiểu.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFAF9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className="h-full antialiased">
      <body>
        <a className="skip-link" href="#noi-dung">Đến nội dung chính</a>
        <header className="site-header">
          <div className="site-header-inner">
            <Link href="/" className="brand" aria-label="Nihongo Lab — Trang chủ">
              <span className="brand-mark" aria-hidden="true" lang="ja">日</span>
              <span>Nihongo Lab<span className="text-primary">.</span></span>
            </Link>
            <Suspense fallback={
              <div className="app-navigation navigation-loading" role="status" aria-label="Đang tải điều hướng">
                <span className="skeleton" /><span className="skeleton" /><span className="skeleton" />
              </div>
            }>
              <Navigation />
            </Suspense>
          </div>
        </header>
        <div id="noi-dung" tabIndex={-1} className="app-content">{children}</div>
      </body>
    </html>
  );
}
