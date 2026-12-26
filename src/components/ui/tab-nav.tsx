"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type TabItem = {
  href: string;
  label: string;
  count?: number;
  active: boolean;
};

/** Tab berupa tautan, jadi pilihannya tersimpan di alamat halaman. Di HP bisa digeser. */
export function TabNav({
  label,
  items,
  replace,
  fit = false,
  className,
}: {
  label: string;
  items: TabItem[];
  /** Tidak menambah riwayat browser. */
  replace?: boolean;
  /** HP: jumlah di atas nama dan lebarnya dibagi rata, supaya enam tab terlihat tanpa digeser. */
  fit?: boolean;
  className?: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const current = items.find((item) => item.active)?.href;
  // Di HP tab yang dipilih bisa berada di luar layar.
  useEffect(() => {
    const tab = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (!nav.current || !tab) return;
    nav.current.scrollLeft =
      tab.offsetLeft -
      nav.current.offsetLeft -
      (nav.current.clientWidth - tab.offsetWidth) / 2;
  }, [current]);
  return (
    <nav
      ref={nav}
      aria-label={label}
      className={cn(
        fit && "max-md:gap-0",
        "flex [scrollbar-width:none] gap-1 overflow-x-auto border-b [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {items.map(({ href, label: text, count, active }) => (
        <Link
          key={href}
          href={href}
          replace={replace}
          scroll={!replace}
          aria-current={active ? "page" : undefined}
          className={cn(
            "focus-visible:ring-ring/50 flex h-11 shrink-0 items-center gap-2 rounded-t-md border-b-2 px-3 text-sm font-semibold transition-colors duration-100 outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
            active
              ? "border-primary text-primary-strong"
              : "text-muted-foreground hover:text-foreground border-transparent",
            fit &&
              "max-md:h-13 max-md:min-w-15 max-md:flex-1 max-md:flex-col-reverse max-md:justify-center max-md:gap-0.5 max-md:px-0 max-md:text-xs",
          )}
        >
          {text}
          {count !== undefined && (
            <span
              className={cn(
                "rounded-tag px-1.5 text-[0.8125rem] tabular-nums",
                active ? "bg-selected" : "bg-secondary",
              )}
            >
              {count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
