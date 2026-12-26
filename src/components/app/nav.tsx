"use client";

import {
  ChartColumn,
  CreditCard,
  House,
  Menu,
  ReceiptText,
  Settings,
  Tags,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const HOME = { href: "/app", label: "Beranda", icon: House };
const ORDERS = { href: "/app/orders", label: "Order", icon: ReceiptText };
const CUSTOMERS = { href: "/app/customers", label: "Pelanggan", icon: Users };
const SERVICES = { href: "/app/services", label: "Layanan", icon: Tags };
const REPORTS = { href: "/app/reports", label: "Laporan", icon: ChartColumn };
const STAFF = { href: "/app/staff", label: "Karyawan", icon: UserCog };
const SUBSCRIPTION = {
  href: "/app/subscription",
  label: "Langganan",
  icon: CreditCard,
};
const SETTINGS = {
  href: "/app/settings",
  label: "Pengaturan",
  icon: Settings,
};

/** Bar bawah hanya muat lima; sisanya masuk "Lainnya". */
const CASHIER_ITEMS = [HOME, ORDERS, CUSTOMERS, SERVICES];
const OWNER_ITEMS = [HOME, ORDERS, CUSTOMERS, REPORTS];
const OWNER_MORE = [SERVICES, STAFF, SUBSCRIPTION, SETTINGS];

/** Sidebar di desktop, bar bawah di HP (§17.1). */
export function Nav({
  isOwner,
  variant,
}: {
  isOwner: boolean;
  variant: "sidebar" | "bottom";
}) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/app" ? pathname === href : pathname.startsWith(href);
  const itemClass = (active: boolean) =>
    cn(
      "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
      variant === "sidebar"
        ? "hover:bg-secondary flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium"
        : "flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium",
      active
        ? cn("text-primary", variant === "sidebar" && "bg-primary/8")
        : "text-muted-foreground",
    );
  const items = isOwner ? OWNER_ITEMS : CASHIER_ITEMS;
  const more = isOwner ? OWNER_MORE : [];
  return (
    <nav
      aria-label="Menu utama"
      className={cn(
        variant === "sidebar"
          ? "flex flex-col gap-1"
          : "bg-card fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden",
      )}
    >
      {(variant === "sidebar" ? [...items, ...more] : items).map(
        ({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={itemClass(isActive(href))}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ),
      )}
      {variant === "bottom" && more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger
            className={itemClass(more.some(({ href }) => isActive(href)))}
          >
            <Menu className="size-5" aria-hidden />
            Lainnya
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-52">
            {more.map(({ href, label, icon: Icon }) => (
              <DropdownMenuItem key={href} asChild className="h-11">
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                >
                  <Icon aria-hidden />
                  {label}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  );
}
