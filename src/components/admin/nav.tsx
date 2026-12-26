"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Ringkasan" },
  { href: "/admin/subscription-payments", label: "Bukti bayar" },
  { href: "/admin/laundries", label: "Laundry" },
  { href: "/admin/plans", label: "Paket" },
];

export function AdminNav({ pending }: { pending: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Menu admin"
      className="flex [scrollbar-width:none] gap-1 overflow-x-auto px-4 md:px-8"
    >
      {ITEMS.map(({ href, label }) => {
        const active =
          href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring/50 flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
              active
                ? "border-primary text-primary"
                : "text-muted-foreground border-transparent",
            )}
          >
            {label}
            {href === "/admin/subscription-payments" && pending > 0 && (
              <span className="bg-primary text-primary-foreground rounded-full px-2 text-xs tabular-nums">
                {pending}
                <span className="sr-only"> menunggu</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
