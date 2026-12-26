import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Judul halaman aplikasi. Di HP judulnya menjadi bilah atas yang menempel, jadi komponen ini harus
 * anak langsung <main> di (shell)/layout.tsx. `back` untuk halaman di bawah halaman lain; di sana
 * tombol aksinya turun ke bawah bilah karena judulnya bisa panjang.
 */
export function PageHeader({
  title,
  description,
  action,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  /** `phoneOnly`: di laptop halaman induknya sudah terlihat di sampingnya. */
  back?: { href: string; label: string; phoneOnly?: boolean };
}) {
  return (
    // -order-1: tetap di atas pita langganan yang dirender layout.
    <div className="-order-1 max-md:contents md:mb-6 md:flex md:flex-wrap md:items-start md:justify-between md:gap-4">
      <div className="max-md:bg-card flex min-w-0 items-center justify-between gap-3 max-md:sticky max-md:top-0 max-md:z-30 max-md:-order-1 max-md:-mx-4 max-md:mb-4 max-md:min-h-15 max-md:border-b max-md:px-4 max-md:py-2 md:flex-1">
        <div className="flex min-w-0 items-center gap-1 md:items-start">
          {back && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              className={cn("-ml-3 md:-mt-1", back.phoneOnly && "lg:hidden")}
            >
              <Link href={back.href} aria-label={`Kembali ke ${back.label}`}>
                <ArrowLeft className="size-5" aria-hidden />
              </Link>
            </Button>
          )}
          <div className="min-w-0 space-y-1">
            <h1 className="text-lg leading-snug font-bold break-words md:text-2xl md:tracking-tight">
              {title}
            </h1>
            {description && (
              <p className="text-muted-foreground max-md:hidden">
                {description}
              </p>
            )}
          </div>
        </div>
        {!back && action}
      </div>
      {(description || (back && action)) && (
        <div
          className={cn(
            "max-md:-order-1 max-md:mb-4 max-md:space-y-3",
            !(back && action) && "md:hidden",
          )}
        >
          {description && (
            <p className="text-muted-foreground text-sm break-words md:hidden">
              {description}
            </p>
          )}
          {back && action}
        </div>
      )}
    </div>
  );
}

/** Judul tanpa bilah atas: panduan awal dan panel admin. */
export function PageTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-bold tracking-tight break-words">
          {title}
        </h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
