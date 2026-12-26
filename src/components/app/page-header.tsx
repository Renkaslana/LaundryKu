import { WashingMachine } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Judul di atas pita biru yang menyambung ke header. Pitanya turun sedikit ke belakang isi
 * pertama, jadi isi itu harus berlatar (kartu atau kolom isian), bukan teks polos.
 * Induknya butuh `isolate overflow-x-clip`. `plain` untuk halaman tanpa pita.
 */
export function PageHeader({
  title,
  description,
  action,
  plain = false,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  plain?: boolean;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-wrap items-start justify-between gap-4",
        !plain &&
          "band text-band-foreground before:bg-band relative before:absolute before:-inset-x-[100vw] before:-top-[100vh] before:-bottom-12 before:-z-10",
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight break-words">
          {title}
        </h1>
        {description && (
          <p className={plain ? "text-muted-foreground" : "text-band-muted"}>
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="bg-card shadow-card flex flex-col items-center gap-1 rounded-xl border px-6 py-12 text-center">
      <span className="bg-tone-blue-soft text-tone-blue mb-3 flex size-14 items-center justify-center rounded-full">
        <WashingMachine className="size-7" aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground max-w-sm text-sm">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
