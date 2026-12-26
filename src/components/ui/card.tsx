import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Permukaan putih dengan bayangan lembut. Padding diatur pemakainya. */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn("bg-card shadow-card rounded-xl border", className)}
      {...props}
    />
  );
}
