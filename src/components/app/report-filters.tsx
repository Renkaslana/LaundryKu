"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { METHOD_LABELS } from "@/lib/payment";
import type { Period } from "@/lib/period";
import { cn } from "@/lib/utils";
import { DateFilter } from "./date-filter";
import { reportHref, type ReportValues } from "./report-href";

export function ReportFilters({
  values,
  presets,
  cashiers,
}: {
  values: ReportValues;
  presets: (Period & { label: string })[];
  /** Kosong jika paketnya tidak memuat rincian per kasir. */
  cashiers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (patch: Partial<ReportValues>) =>
    startTransition(() => router.replace(reportHref({ ...values, ...patch })));
  return (
    <div
      aria-busy={pending}
      className="mb-6 space-y-3 transition-opacity aria-busy:opacity-60"
    >
      <nav
        aria-label="Periode"
        className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0"
      >
        {presets.map(({ label, from, to }) => {
          const active = from === values.from && to === values.to;
          return (
            <Link
              key={label}
              href={reportHref({ ...values, from, to })}
              replace
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center rounded-lg border px-3 text-sm font-medium",
                active
                  ? "border-primary bg-tone-blue-soft text-tone-blue-ink"
                  : "bg-card hover:bg-secondary",
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DateFilter
          label="Dari"
          value={values.from}
          max={values.to}
          onChange={(from) => from && go({ from })}
        />
        <DateFilter
          label="Sampai"
          value={values.to}
          min={values.from}
          onChange={(to) => to && go({ to })}
        />
        <label className="text-sm">
          <span className="text-muted-foreground mb-1 block">Metode</span>
          <NativeSelect
            className="bg-card"
            value={values.method}
            onChange={(e) => go({ method: e.target.value })}
          >
            <NativeSelectOption value="">Semua</NativeSelectOption>
            {Object.entries(METHOD_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {cashiers.length > 0 && (
          <label className="text-sm">
            <span className="text-muted-foreground mb-1 block">
              Dicatat oleh
            </span>
            <NativeSelect
              className="bg-card"
              value={values.cashier}
              onChange={(e) => go({ cashier: e.target.value })}
            >
              <NativeSelectOption value="">Semua</NativeSelectOption>
              {cashiers.map(({ id, name }) => (
                <NativeSelectOption key={id} value={id}>
                  {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
      </div>
    </div>
  );
}
