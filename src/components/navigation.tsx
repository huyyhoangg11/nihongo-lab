"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/today", label: "Hôm nay", icon: "today" },
  { href: "/study", label: "Học", icon: "study" },
  { href: "/", label: "Bộ bài", icon: "book" },
  { href: "/search", label: "Tra cứu", icon: "search" },
  { href: "/history", label: "Lịch sử", icon: "history" },
  { href: "/login", label: "Tài khoản", icon: "account" },
] as const;

function NavigationIcon({ name }: { name: typeof destinations[number]["icon"] }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "today" && <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" /></>}
      {name === "study" && <><rect x="3.5" y="6" width="13" height="12" rx="2.5" /><path d="M7.5 3.5h11a2 2 0 0 1 2 2V15" /><path d="M7 10.5h6M7 14h4" /></>}
      {name === "search" && <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>}
      {name === "book" && <><path d="M12 5.5C9 3.5 5.5 3.5 3 4.5v15c2.5-1 6-1 9 1 3-2 6.5-2 9-1v-15c-2.5-1-6-1-9 1Z" /><path d="M12 5.5v15" /></>}
      {name === "history" && <><path d="M3 10a9 9 0 1 1 2.5 8.5M3 4v6h6" /><path d="M12 7v5l3 2" /></>}
      {name === "account" && <><circle cx="12" cy="8" r="3.5" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>}
    </svg>
  );
}

export function Navigation() {
  const pathname = usePathname();

  return (
    <nav className="app-navigation" aria-label="Điều hướng chính">
      {destinations.map(({ href, label, icon }) => {
        const section = href !== "/" && href !== "/study" && pathname.startsWith(`${href}/`);
        const today = href === "/today" && pathname === "/progress";
        const study = href === "/study" && (pathname.startsWith("/study/") || pathname.startsWith("/lessons/") || pathname.startsWith("/kanji/") || pathname === "/review" || pathname === "/mistakes");
        const current = pathname === href || section ? "page" : study || today ? "location" : href === "/" && pathname.startsWith("/attempts/") ? "location" : undefined;
        return (
          <Link key={href} href={href} className="nav-link" aria-current={current}>
            <NavigationIcon name={icon} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
