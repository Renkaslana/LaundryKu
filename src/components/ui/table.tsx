import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Bisa digeser ke samping di HP; halamannya sendiri tidak ikut bergeser. */
export function Table({
  className,
  label,
  ...props
}: ComponentProps<"table"> & { label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="bg-card shadow-card focus-visible:ring-ring/50 overflow-x-auto rounded-xl border outline-none focus-visible:ring-[3px]"
    >
      <table className={cn("w-full tabular-nums", className)} {...props} />
    </div>
  );
}

export const TableHead = ({ className, ...props }: ComponentProps<"thead">) => (
  <thead
    className={cn("bg-tone-blue-soft text-tone-blue-ink text-sm", className)}
    {...props}
  />
);

export const TableBody = ({ className, ...props }: ComponentProps<"tbody">) => (
  <tbody className={cn("divide-y", className)} {...props} />
);

export const TableRow = ({ className, ...props }: ComponentProps<"tr">) => (
  <tr
    className={cn("in-[tbody]:hover:bg-secondary/60", className)}
    {...props}
  />
);

export const Th = ({ className, ...props }: ComponentProps<"th">) => (
  <th
    scope="col"
    className={cn(
      "px-4 py-3 text-left font-semibold whitespace-nowrap",
      className,
    )}
    {...props}
  />
);

export const Td = ({ className, ...props }: ComponentProps<"td">) => (
  <td className={cn("px-4 py-3 whitespace-nowrap", className)} {...props} />
);
