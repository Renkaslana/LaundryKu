import Link from "next/link";
import { Button } from "./button";

/** Isi salah satu: `hrefFor` (tautan) atau `onPage` (di komponen client). */
export function Pagination({
  page,
  pageCount,
  hrefFor,
  onPage,
}: {
  page: number;
  pageCount: number;
  hrefFor?: (page: number) => string;
  onPage?: (page: number) => void;
}) {
  if (pageCount <= 1) return null;
  const move = (target: number, label: string) => {
    const possible = target >= 1 && target <= pageCount;
    return possible && hrefFor ? (
      <Button asChild variant="outline">
        <Link href={hrefFor(target)}>{label}</Link>
      </Button>
    ) : (
      <Button
        type="button"
        variant="outline"
        disabled={!possible}
        onClick={onPage && (() => onPage(target))}
      >
        {label}
      </Button>
    );
  };
  return (
    <nav
      aria-label="Halaman"
      className="mt-4 flex items-center justify-between gap-4"
    >
      {move(page - 1, "Sebelumnya")}
      <span className="text-muted-foreground text-center text-sm tabular-nums">
        Halaman {page} dari {pageCount}
      </span>
      {move(page + 1, "Berikutnya")}
    </nav>
  );
}
