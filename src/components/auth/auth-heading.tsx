import type { ReactNode } from "react";

/** Judul halaman lupa dan atur ulang password. Masuk dan Daftar memakai PanelHeading. */
export function AuthHeading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-7 space-y-2 md:pt-16">
      <h1 className="text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance sm:text-4xl">
        {title}
      </h1>
      {children && <p className="text-muted-foreground">{children}</p>}
    </div>
  );
}
