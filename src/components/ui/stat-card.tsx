import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { type Tone, TONES } from "./tone";

/** Kartu angka: ikon berwarna dan gradien tipis senada (§17). */
export function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
  size = "default",
  className,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone: Tone;
  href?: string;
  size?: "default" | "large";
  className?: string;
}) {
  const color = TONES[tone];
  const body = (
    <>
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg text-white",
          color.chip,
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className={cn("block text-sm font-medium", color.ink)}>
          {label}
        </span>
        <span
          className={cn(
            "block font-bold break-words tabular-nums",
            size === "large" ? "text-3xl" : "text-2xl",
          )}
        >
          {value}
        </span>
      </span>
    </>
  );
  const classes = cn(
    "bg-card shadow-card flex flex-col gap-3 rounded-xl border bg-linear-to-br to-card to-70% p-4",
    color.wash,
    className,
  );
  return href ? (
    <Link
      href={href}
      className={cn(
        classes,
        "focus-visible:ring-ring/50 transition-transform duration-200 ease-out outline-none hover:-translate-y-0.5 focus-visible:ring-[3px] active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}
