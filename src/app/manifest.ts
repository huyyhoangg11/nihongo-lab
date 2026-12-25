import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nihongo Lab",
    short_name: "Nihongo Lab",
    description: "Học tiếng Nhật JLPT N5–N1: từ vựng, Kanji, ngữ pháp, luyện đề và trợ lý AI.",
    lang: "vi",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#FFFAF9",
    theme_color: "#FFFAF9",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
