import { type LucideIcon, WashingMachine } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  children,
  action,
  icon: Icon = WashingMachine,
  framed = true,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  /** `false` di dalam bingkai lain, misalnya DataList. */
  framed?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-1 px-6 py-12 text-center",
        framed && "bg-card shadow-card rounded-xl border",
      )}
    >
      <span className="bg-selected text-primary mb-3 flex size-14 items-center justify-center rounded-full">
        <Icon className="size-7" aria-hidden />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="text-muted-foreground max-w-sm text-sm">{children}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
