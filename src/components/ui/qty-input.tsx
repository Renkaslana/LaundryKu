"use client";

import { Minus, Plus } from "lucide-react";
import type { ComponentProps } from "react";
import { stepQty } from "@/lib/qty";
import { cn } from "@/lib/utils";

/**
 * Jumlah dengan tombol − dan +, dan tetap bisa diketik ("3,5"). Kosong berarti nol.
 * Tombolnya dilewati Tab; dari keyboard pakai panah atas dan bawah.
 */
export function QtyInput({
  value,
  onValueChange,
  label,
  unit,
  step = 100,
  decimal = false,
  className,
  disabled,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "step"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Nama barangnya, untuk pembaca layar. */
  label: string;
  unit: string;
  /** Perseratus satuan: 100 = 1 kg. */
  step?: number;
  decimal?: boolean;
}) {
  const move = (by: number) => onValueChange(stepQty(value, by));
  const button =
    "text-primary-strong hover:bg-selected flex w-11 shrink-0 items-center justify-center transition-colors duration-100 disabled:text-muted-foreground/50 disabled:hover:bg-transparent";
  return (
    <div
      className={cn(
        "bg-card border-input focus-within:border-ring focus-within:ring-ring/50 has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20 flex h-11 w-40 shrink-0 overflow-hidden rounded-md border transition-[color,box-shadow] focus-within:ring-[3px] sm:w-44",
        disabled && "opacity-50",
        className,
      )}
    >
      <button
        type="button"
        tabIndex={-1}
        className={button}
        aria-label={`Kurangi ${label}`}
        disabled={disabled || stepQty(value, 0) === ""}
        onClick={() => move(-step)}
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <span className="flex min-w-0 flex-1 items-center justify-center gap-1">
        <input
          type="text"
          inputMode={decimal ? "decimal" : "numeric"}
          autoComplete="off"
          placeholder="0"
          aria-label={`Jumlah ${label}, ${unit}`}
          className="placeholder:text-muted-foreground h-full w-full min-w-0 bg-transparent text-right text-base font-semibold tabular-nums outline-none"
          disabled={disabled}
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            move(event.key === "ArrowUp" ? step : -step);
          }}
          {...props}
        />
        <span
          className="text-muted-foreground shrink-0 pr-1 text-sm"
          aria-hidden
        >
          {unit}
        </span>
      </span>
      <button
        type="button"
        tabIndex={-1}
        className={button}
        aria-label={`Tambah ${label}`}
        disabled={disabled}
        onClick={() => move(step)}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
