"use client";

import { type ComponentProps, useLayoutEffect, useRef } from "react";
import { caretAfterDigits, groupDigits, moneyDigits } from "@/lib/money-input";
import { cn } from "@/lib/utils";
import { Input } from "./input";

/** Rupiah dengan pemisah ribuan. Nilainya angka polos ("15000"), kosong jika belum diisi. */
export function MoneyInput({
  value,
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "ref"> & {
  value: string;
  onValueChange: (digits: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const text = groupDigits(moneyDigits(value));

  // Titik ribuan menggeser isi; kembalikan kursor ke belakang angka yang sama.
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    const at = caretAfterDigits(input.current.value, caret.current);
    input.current.setSelectionRange(at, at);
    caret.current = null;
  });

  return (
    <div className="relative">
      <span
        className="text-muted-foreground pointer-events-none absolute inset-y-0 left-3 flex items-center"
        aria-hidden
      >
        Rp
      </span>
      <Input
        ref={input}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        className={cn("pl-10 tabular-nums", className)}
        value={text}
        onChange={({ target }) => {
          const end = target.selectionStart ?? target.value.length;
          const digits = moneyDigits(target.value);
          const before = target.value.slice(0, end).replace(/\D/g, "").length;
          const dropped =
            target.value.replace(/\D/g, "").length - digits.length;
          caret.current = Math.max(0, before - dropped);
          onValueChange(digits);
        }}
        {...props}
      />
    </div>
  );
}
