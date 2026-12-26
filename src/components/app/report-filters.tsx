"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { METHOD_LABELS } from "@/lib/payment";
import { DateFilter } from "./date-filter";
import { reportHref, type ReportValues } from "./report-href";

type Props = {
  values: ReportValues;
  /** Kosong jika paketnya tidak memuat rincian per kasir. */
  cashiers: { id: string; name: string }[];
};

export function ReportFilterButton({ values, cashiers }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const active = [values.method, values.cashier].filter(Boolean).length;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="outline"
        aria-busy={pending}
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal aria-hidden />
        <span>
          <span className="max-md:hidden">Tanggal dan filter</span>
          <span className="md:hidden">Filter</span>
          {active > 0 && ` (${active})`}
        </span>
      </Button>
      <DialogContent variant="sheet">
        <FilterForm
          {...{ values, cashiers }}
          onApply={(next) => {
            setOpen(false);
            startTransition(() => router.replace(reportHref(next)));
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function FilterForm({
  values,
  cashiers,
  onApply,
}: Props & { onApply: (values: ReportValues) => void }) {
  const [draft, setDraft] = useState(values);
  const update = (patch: Partial<ReportValues>) =>
    setDraft((current) => ({ ...current, ...patch }));
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        // Tanggal yang dikosongkan kembali ke yang sedang tampil.
        onApply({
          ...draft,
          from: draft.from || values.from,
          to: draft.to || values.to,
        });
      }}
    >
      <DialogHeader>
        <DialogTitle>Tanggal dan filter</DialogTitle>
        <DialogDescription className="sr-only">
          Pilih rentang tanggal, metode, dan pencatat pembayaran.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        <div className="grid grid-cols-2 gap-3 *:max-w-none!">
          <DateFilter
            label="Dari"
            value={draft.from}
            max={draft.to}
            onChange={(from) => update({ from })}
          />
          <DateFilter
            label="Sampai"
            value={draft.to}
            min={draft.from}
            onChange={(to) => update({ to })}
          />
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Metode</span>
          <NativeSelect
            value={draft.method}
            onChange={(e) => update({ method: e.target.value })}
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
          <label className="block text-sm">
            <span className="mb-1.5 block font-semibold">Dicatat oleh</span>
            <NativeSelect
              value={draft.cashier}
              onChange={(e) => update({ cashier: e.target.value })}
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
      </DialogBody>
      <DialogFooter className="flex-row *:flex-1 sm:*:flex-none">
        <Button
          type="button"
          variant="outline"
          onClick={() => setDraft({ ...draft, method: "", cashier: "" })}
        >
          Kosongkan
        </Button>
        <Button type="submit">Terapkan</Button>
      </DialogFooter>
    </form>
  );
}
