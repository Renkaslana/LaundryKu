"use client";

import { House, ReceiptText, Store, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BOTTOM_NAV, type Item, SideLink, TAB } from "@/components/app/nav";
import { cn } from "@/lib/utils";

const PAYMENTS = "/admin/subscription-payments";
const ITEMS: Item[] = [
  { href: "/admin", label: "Ringkasan", icon: House },
  { href: PAYMENTS, label: "Bukti bayar", icon: ReceiptText },
  { href: "/admin/laundries", label: "Laundry", icon: Store },
  { href: "/admin/plans", label: "Paket", icon: Tags },
];

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));
}

function Count({ value, className }: { value: number; className: string }) {
  return (
    <span
      className={cn(
        "min-w-5 rounded-full px-1.5 text-center text-xs leading-5 tabular-nums",
        className,
      )}
    >
      {value}
      <span className="sr-only"> menunggu</span>
    </span>
  );
}

export function AdminSideNav({ pending }: { pending: number }) {
  const isActive = useIsActive();
  return (
    <nav aria-label="Menu admin">
      <ul className="space-y-1">
        {ITEMS.map((item) => (
          <li key={item.href}>
            <SideLink {...item} active={isActive(item.href)}>
              {item.href === PAYMENTS && pending > 0 && (
                <Count
                  value={pending}
                  className="text-primary-strong bg-white max-lg:absolute max-lg:top-1 max-lg:right-3 lg:ml-auto"
                />
              )}
            </SideLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AdminBottomNav({ pending }: { pending: number }) {
  const isActive = useIsActive();
  return (
    <nav aria-label="Menu admin" className={BOTTOM_NAV}>
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className={cn(
            TAB,
            isActive(href) ? "text-primary-strong" : "text-muted-foreground",
          )}
        >
          <span className="relative">
            <Icon className="size-5" aria-hidden />
            {href === PAYMENTS && pending > 0 && (
              <Count
                value={pending}
                className="bg-primary text-primary-foreground absolute -top-2 left-3"
              />
            )}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
