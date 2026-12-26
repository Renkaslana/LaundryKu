"use client";

import {
  ChartColumn,
  CreditCard,
  HandCoins,
  House,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  Tags,
  UserCog,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const HOME = { href: "/app", label: "Beranda", icon: House };
const ORDERS = { href: "/app/orders", label: "Order", icon: ReceiptText };
const CREATE = "/app/orders/create";
const CUSTOMERS = { href: "/app/customers", label: "Pelanggan", icon: Users };
const RECEIVABLES = {
  href: "/app/payments/receivables",
  label: "Piutang",
  icon: HandCoins,
};
const REPORTS = { href: "/app/reports", label: "Laporan", icon: ChartColumn };
const SERVICES = { href: "/app/services", label: "Layanan", icon: Tags };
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

/** Hanya menu yang boleh dibuka tiap peran (§6). Server tetap memeriksa sendiri. */
const MENU: Record<
  "owner" | "cashier",
  { daily: Item[]; manage: Item[]; more: Item[] }
> = {
  owner: {
    daily: [HOME, ORDERS, CUSTOMERS, RECEIVABLES, REPORTS],
    manage: [SERVICES, STAFF, SUBSCRIPTION, SETTINGS],
    more: [RECEIVABLES, REPORTS, SERVICES, STAFF, SUBSCRIPTION, SETTINGS],
  },
  cashier: {
    daily: [HOME, ORDERS, CUSTOMERS, RECEIVABLES, SERVICES],
    manage: [],
    // Hanya dua sisanya: Piutang langsung di menu bawah, Layanan dibuka dari Beranda.
    more: [],
  },
};

export type Item = typeof HOME;

function useIsActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/app"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
}

/** Satu tautan di menu samping. Dipakai juga oleh panel admin. */
export function SideLink({
  href,
  label,
  icon: Icon,
  active,
  children,
}: Item & {
  active: boolean;
  /** Di belakang nama, misalnya jumlah yang menunggu. */
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-14 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold transition-colors duration-100 outline-none focus-visible:ring-[3px] focus-visible:ring-white/70 focus-visible:ring-inset lg:h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
        active ? "bg-primary text-white" : "hover:bg-white/10 hover:text-white",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      {label}
      {children}
    </Link>
  );
}

/** Menu samping: ikon dan nama kecil di tablet, lengkap mulai 1024 px. */
export function SideNav({ role }: { role: keyof typeof MENU }) {
  const isActive = useIsActive();
  const { daily, manage } = MENU[role];
  const link = (item: Item) => (
    <li key={item.href}>
      <SideLink {...item} active={isActive(item.href)} />
    </li>
  );
  return (
    <nav aria-label="Menu utama">
      <ul className="space-y-1">{daily.map(link)}</ul>
      {manage.length > 0 && (
        <>
          <p
            id="kelola-usaha"
            className="mx-2 mt-3 border-t border-white/15 pt-3 text-[0.8125rem] max-lg:mb-0 max-lg:h-0 max-lg:overflow-hidden max-lg:text-transparent lg:mx-3 lg:mb-2"
          >
            Kelola usaha
          </p>
          <ul aria-labelledby="kelola-usaha" className="space-y-1">
            {manage.map(link)}
          </ul>
        </>
      )}
    </nav>
  );
}

export const BOTTOM_NAV =
  "bg-card fixed inset-x-0 bottom-0 z-40 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden";
export const TAB =
  "focus-visible:ring-ring/50 flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-inset";

/** Menu bawah HP. */
export function BottomNav({
  role,
  canCreate,
}: {
  role: keyof typeof MENU;
  /** Order baru bisa dicatat: ada layanan aktif dan langganan belum habis. */
  canCreate: boolean;
}) {
  const isActive = useIsActive();
  const { more } = MENU[role];
  const pathname = usePathname();
  // Form order memakai dasar layar untuk total dan tombol simpan.
  const filling =
    (pathname === CREATE && canCreate) ||
    /^\/app\/orders\/\d+\/edit$/.test(pathname);
  const color = (active: boolean) =>
    active ? "text-primary-strong" : "text-muted-foreground";
  const link = ({ href, label, icon: Icon }: Item) => {
    const active = isActive(href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(TAB, color(active))}
      >
        <Icon className="size-5" aria-hidden />
        {label}
      </Link>
    );
  };
  if (filling) return null;
  const moreActive = more.some(({ href }) => isActive(href));
  return (
    <nav aria-label="Menu utama" className={BOTTOM_NAV}>
      {link(HOME)}
      {link(ORDERS)}
      {canCreate && (
        <Link
          href={CREATE}
          aria-label="Order baru"
          className={cn(TAB, "group text-primary-foreground")}
        >
          <span className="bg-primary group-active:bg-primary-strong flex h-13 w-14 flex-col items-center justify-center gap-0.5 rounded-lg">
            <Plus className="size-5" aria-hidden />
            Baru
          </span>
        </Link>
      )}
      {link(CUSTOMERS)}
      {more.length === 0 ? (
        link(RECEIVABLES)
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger className={cn(TAB, color(moreActive))}>
            <Menu className="size-5" aria-hidden />
            Lainnya
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-52">
            {more.map(({ href, label, icon: Icon }) => (
              <DropdownMenuItem key={href} asChild className="h-11">
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className="aria-[current=page]:text-primary-strong aria-[current=page]:font-semibold"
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
