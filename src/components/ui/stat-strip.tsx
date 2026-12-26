import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Stat = {
  label: string;
  value: ReactNode;
  /** Keterangan pendek di bawah angka. */
  note?: ReactNode;
  /** Daftar yang menjelaskan angka ini. */
  href?: string;
  /** Angka utama: lebih besar, dan satu baris sendiri di HP. Hanya untuk yang pertama. */
  hero?: boolean;
};

/** Dua sampai lima angka dalam satu bingkai. Yang punya `href` bisa ditekan. */
export function StatStrip({
  label,
  items,
  compact = false,
  className,
}: {
  label: string;
  items: Stat[];
  /** Tetap satu baris di HP. Untuk paling banyak empat angka pendek. */
  compact?: boolean;
  className?: string;
}) {
  const hero = items.some((item) => item.hero);
  // Yang tersisa sendirian di baris terakhir HP dilebarkan supaya tidak ada petak kosong.
  const widenLast = !compact && (items.length - (hero ? 1 : 0)) % 2 === 1;
  return (
    <ul
      aria-label={label}
      className={cn(
        // Pemisahnya adalah latar yang terlihat lewat celah 1 px.
        "bg-border grid gap-px overflow-hidden rounded-xl border lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none",
        compact
          ? "auto-cols-fr grid-flow-col max-lg:text-center"
          : "grid-cols-2",
        className,
      )}
    >
      {items.map(({ label: name, value, note, href, hero: isHero }, i) => {
        const body = (
          <>
            <span
              className={cn(
                "text-muted-foreground flex items-center gap-2 text-sm",
                compact
                  ? "justify-center lg:justify-between"
                  : "justify-between",
              )}
            >
              {name}
              {href && (
                <ChevronRight
                  className={cn("size-4 shrink-0", compact && "max-lg:hidden")}
                  aria-hidden
                />
              )}
            </span>
            <span
              className={cn(
                "block leading-tight font-bold break-words tabular-nums",
                isHero
                  ? "text-[1.75rem] tracking-tight"
                  : hero
                    ? "text-lg lg:text-[1.375rem]"
                    : "text-xl lg:text-[1.375rem]",
              )}
            >
              {value}
            </span>
            {note && (
              <span className="text-muted-foreground block text-sm">
                {note}
              </span>
            )}
          </>
        );
        const box = cn(
          "w-full min-w-0 space-y-1",
          compact ? "px-1 py-3 lg:p-4" : "p-4",
        );
        return (
          <li
            key={name}
            className={cn(
              "bg-card flex",
              isHero && "col-span-2",
              widenLast && i === items.length - 1 && "col-span-2 lg:col-span-1",
            )}
          >
            {href ? (
              <Link
                href={href}
                className={cn(
                  box,
                  "hover:bg-selected focus-visible:ring-ring/50 transition-colors duration-100 outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
                )}
              >
                {body}
              </Link>
            ) : (
              <div className={box}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
