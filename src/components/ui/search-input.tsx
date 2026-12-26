"use client";

import { Search, X } from "lucide-react";
import { type ComponentProps, useRef } from "react";
import { cn } from "@/lib/utils";
import { Input } from "./input";

/** Kolom cari dengan ikon dan tombol hapus. */
export function SearchInput({
  value,
  onValueChange,
  label,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type" | "ref"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Dibaca pembaca layar, dan menjadi contoh isian jika `placeholder` kosong. */
  label: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("relative w-full", className)}>
      <Search
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
        aria-hidden
      />
      <Input
        ref={input}
        type="search"
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        className="pr-11 pl-10 text-ellipsis [&::-webkit-search-cancel-button]:hidden"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        {...props}
      />
      {value !== "" && (
        <button
          type="button"
          aria-label="Hapus pencarian"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
          onClick={() => {
            onValueChange("");
            input.current?.focus();
          }}
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
