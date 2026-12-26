import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LinkedItem, LinkedRow } from "./data-row";
import { Skeleton } from "./skeleton";

export type Column<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "right";
  /** Kelas untuk sel dan kepala tabel, misalnya lebar. */
  className?: string;
  /**
   * Tempatnya di kartu HP. `lead`: kotak centang atau ikon di kiri. `title`: baris pertama.
   * `detail`: baris berikutnya. `side`: kanan. `none`: hanya tampil di tabel.
   */
  card: "lead" | "title" | "detail" | "side" | "none";
};

const FRAME = "bg-card shadow-card overflow-hidden rounded-xl border";

/**
 * Satu daftar dengan satu definisi kolom: tabel mulai 1024 px, kartu di bawahnya.
 * Isi sel dirender dua kali, jadi jangan memakai `id` di dalamnya.
 */
export function DataList<T>({
  label,
  columns,
  rows,
  rowKey,
  hrefFor,
  isSelected,
  rowClassName,
  empty,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Tautan baris, dipasang di kolom `title`. Boleh berbeda antara tabel dan kartu. */
  hrefFor?: (row: T, view: "table" | "card") => string | undefined;
  isSelected?: (row: T) => boolean;
  rowClassName?: string;
  /** Pengganti daftar jika kosong, biasanya `<EmptyState framed={false}>`. */
  empty: ReactNode;
}) {
  if (rows.length === 0) return <div className={FRAME}>{empty}</div>;

  const content = (
    column: Column<T>,
    row: T,
    view: "table" | "card" = "card",
  ) => {
    const href = column.card === "title" && hrefFor?.(row, view);
    return href ? (
      <Link
        href={href}
        scroll={view === "card"}
        data-row-link
        className="focus-visible:ring-ring/50 hover:text-primary-strong rounded-sm outline-none focus-visible:ring-[3px]"
      >
        {column.cell(row)}
      </Link>
    ) : (
      column.cell(row)
    );
  };
  const rowClass = (row: T, view: "table" | "card") =>
    cn(
      "transition-colors duration-100",
      hrefFor?.(row, view) && "hover:bg-secondary/70 cursor-pointer",
      isSelected?.(row) && "bg-selected hover:bg-selected",
      rowClassName,
    );
  const slot = (name: Column<T>["card"]) =>
    columns.filter((column) => column.card === name);

  return (
    <div className={FRAME}>
      <table
        aria-label={label}
        className="hidden w-full text-sm tabular-nums lg:table"
      >
        <thead className="text-muted-foreground bg-background text-[0.8125rem]">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  "h-10 px-3 text-left font-semibold whitespace-nowrap first:pl-5 last:pr-5",
                  column.align === "right" && "text-right",
                  column.className,
                )}
              >
                {column.card === "lead" && typeof column.header === "string" ? (
                  <span className="sr-only">{column.header}</span>
                ) : (
                  column.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y border-t">
          {rows.map((row) => (
            <LinkedRow key={rowKey(row)} className={rowClass(row, "table")}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    "h-14 px-3 py-2 first:pl-5 last:pr-5",
                    column.align === "right" && "text-right",
                    column.card === "title" && "text-[0.9375rem] font-semibold",
                    column.className,
                  )}
                >
                  {content(column, row, "table")}
                </td>
              ))}
            </LinkedRow>
          ))}
        </tbody>
      </table>

      <ul aria-label={label} className="divide-y tabular-nums lg:hidden">
        {rows.map((row) => (
          <LinkedItem
            key={rowKey(row)}
            className={cn(
              "relative flex min-h-14 gap-3 p-4",
              rowClass(row, "card"),
            )}
          >
            {slot("lead").map((column) => (
              <div key={column.key} className="shrink-0">
                {content(column, row)}
              </div>
            ))}
            <div className="min-w-0 flex-1 space-y-0.5 break-words">
              {slot("title").map((column) => (
                <div key={column.key} className="font-semibold">
                  {content(column, row)}
                </div>
              ))}
              {slot("detail").map((column) => (
                <div
                  key={column.key}
                  className="text-muted-foreground text-sm empty:hidden"
                >
                  {content(column, row)}
                </div>
              ))}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-sm empty:hidden">
              {slot("side").map((column) => (
                <div key={column.key} className="empty:hidden">
                  {content(column, row)}
                </div>
              ))}
            </div>
          </LinkedItem>
        ))}
      </ul>
    </div>
  );
}

/** Kerangka saat daftar dimuat, setinggi baris aslinya supaya layar tidak meloncat. */
export function DataListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" className={cn(FRAME, "divide-y")}>
      <span className="sr-only">Memuat daftar…</span>
      <div className="bg-background hidden h-10 lg:block" aria-hidden />
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-6 p-4 lg:h-14 lg:px-5 lg:py-0"
        >
          <div className="flex-1 space-y-2 lg:flex lg:items-center lg:gap-6 lg:space-y-0">
            <Skeleton className="h-4 w-2/5 lg:w-1/4" />
            <Skeleton className="h-4 w-3/5 lg:w-1/3" />
          </div>
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
    </div>
  );
}
