import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Kotak abu-abu pengganti isi yang sedang dimuat. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      aria-hidden
      className={cn(
        "bg-border animate-pulse rounded-md motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}
