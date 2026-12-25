"use client";
import { useEffect } from "react";

// H4: đăng ký service worker ở production để cài như ứng dụng và có trang ngoại tuyến.
export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
