"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Shop" },
  { href: "/why-poppy", label: "Why Poppy" },
  { href: "/orders", label: "Orders" },
  { href: "/activity", label: "Activity" },
  { href: "/agents", label: "Agents" },
  { href: "/account", label: "Account" }
];

export function NavLinks() {
  const pathname = usePathname();
  return (
    <>
      {LINKS.map(({ href, label }) => {
        const active = href === "/" ? pathname === "/" || pathname.startsWith("/products") : pathname.startsWith(href);
        return (
          <Link key={href} href={href} className="nowrap" aria-current={active ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </>
  );
}
