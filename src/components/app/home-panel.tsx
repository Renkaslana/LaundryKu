import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Bingkai berjudul dengan baris-baris yang menempel ke tepinya. */
export function Panel({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-card shadow-card overflow-hidden rounded-xl border">
      <div className="border-b px-4 py-3.5 lg:px-5">
        <h2 className="font-bold">{title}</h2>
        {note && <p className="text-muted-foreground text-sm">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export type Task = {
  icon: LucideIcon;
  /** Warna ikon, hanya token status dan masalah. */
  ink: string;
  title: string;
  text: string;
  action?: { href: string; label: string; name: string };
};

export function TaskList({
  tasks,
  compact = false,
}: {
  tasks: Task[];
  /** HP: satu baris per hal, seluruh barisnya bisa ditekan. Rinciannya ada di halaman tujuan. */
  compact?: boolean;
}) {
  return (
    <ul className="divide-y tabular-nums">
      {tasks.map(({ icon: Icon, ink, title, text, action }) => (
        <li key={title}>
          {compact && action && (
            <Link
              href={action.href}
              className="active:bg-secondary focus-visible:ring-ring/50 flex min-h-12 items-center gap-3 px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-inset md:hidden"
            >
              <Icon className={cn("size-5 shrink-0", ink)} aria-hidden />
              <span className="min-w-0 flex-1 break-words">{title}</span>
              <ChevronRight
                className="text-muted-foreground size-4 shrink-0"
                aria-hidden
              />
            </Link>
          )}
          <div
            className={cn(
              "flex items-center gap-3 px-4 py-3 lg:px-5",
              compact && action && "max-md:hidden",
            )}
          >
            <Icon className={cn("size-5 shrink-0", ink)} aria-hidden />
            <div className="min-w-0 flex-1 break-words">
              <p className="font-semibold">{title}</p>
              <p className="text-muted-foreground line-clamp-3 text-sm">
                {text}
              </p>
            </div>
            {action && (
              <Button asChild variant="outline" className="shrink-0">
                <Link href={action.href} aria-label={action.name}>
                  {action.label}
                </Link>
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
