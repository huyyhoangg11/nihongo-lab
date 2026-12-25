"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const destinations = [
  { href: "/", label: "Bộ bài", icon: "book" },
  { href: "/history", label: "Lịch sử", icon: "history" },
  { href: "/login", label: "Tài khoản", icon: "account" },
] as const;

function NavigationIcon({ name }: { name: typeof destinations[number]["icon"] }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
        const current = pathname === href || (href === "/login" && pathname.startsWith("/login/")) ? "page" : href === "/" && pathname.startsWith("/attempts/") ? "location" : undefined;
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
