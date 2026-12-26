import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Section({
  title,
  description,
  isPageTitle,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** Judulnya sudah menjadi judul halaman di bawah 1024 px. */
  isPageTitle?: boolean;
  children: ReactNode;
}) {
  return (
    <section className="bg-card shadow-card space-y-6 rounded-xl border p-4 sm:p-6">
      <div
        className={cn(
          "space-y-1",
          isPageTitle && !description && "max-lg:sr-only",
        )}
      >
        <h2 className={cn("font-bold", isPageTitle && "max-lg:sr-only")}>
          {title}
        </h2>
        {description && (
          <p className="text-muted-foreground text-sm">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}
