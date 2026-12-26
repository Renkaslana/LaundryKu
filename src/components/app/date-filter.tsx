"use client";

import { Input } from "@/components/ui/input";

export function DateFilter({
  label,
  value,
  onChange,
  ...props
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 flex-1 text-sm sm:max-w-44">
      <span className="text-muted-foreground mb-1 block">{label}</span>
      <Input
        type="date"
        className="bg-card"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </label>
  );
}
