"use client";

import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/utils";

/** Pilih satu dari 2 sampai 4 pilihan pendek. Lebih dari itu pakai NativeSelect. */
export function Segmented<T extends string>({
  label,
  value,
  onValueChange,
  options,
  className,
}: {
  label: string;
  value: T;
  onValueChange: (value: T) => void;
  options: readonly { value: T; label: string }[];
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label={label}
      orientation="horizontal"
      value={value}
      onValueChange={(next) => onValueChange(next as T)}
      className={cn("flex gap-2", className)}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="border-button-border bg-card hover:bg-selected data-[state=checked]:border-primary data-[state=checked]:bg-selected data-[state=checked]:text-primary-strong data-[state=checked]:inset-ring-primary focus-visible:ring-ring/50 min-h-11 min-w-0 flex-1 rounded-md border px-3 text-sm font-semibold transition-colors duration-100 outline-none focus-visible:ring-[3px] data-[state=checked]:inset-ring"
        >
          {option.label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
