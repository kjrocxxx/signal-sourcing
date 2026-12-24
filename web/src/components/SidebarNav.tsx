"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SignalsIcon, AnalyticsIcon, SettingsIcon } from "@/components/icons";

const ITEMS = [
  { href: "/", label: "Signals", Icon: SignalsIcon },
  { href: "/analytics", label: "Analytics", Icon: AnalyticsIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map(({ href, label, Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? "bg-[var(--brand-purple-light)] text-[var(--brand-purple-dark)]"
                : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-800"
            }`}
          >
            <Icon className={`h-5 w-5 ${active ? "text-[var(--brand-purple)]" : "text-neutral-400"}`} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
