import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  const link = (target: number, label: ReactNode) =>
    target < 1 || target > pageCount ? (
      <Button variant="outline" disabled>
        {label}
      </Button>
    ) : (
      <Button asChild variant="outline">
        <Link href={hrefFor(target)}>{label}</Link>
      </Button>
    );
  return (
    <nav
      aria-label="Halaman"
      className="mt-4 flex items-center justify-between gap-4"
    >
      {link(page - 1, "Sebelumnya")}
      <span className="text-muted-foreground text-sm tabular-nums">
        Halaman {page} dari {pageCount}
      </span>
      {link(page + 1, "Berikutnya")}
    </nav>
  );
}
