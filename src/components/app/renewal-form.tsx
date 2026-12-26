"use client";

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { formatRupiah } from "@/lib/format";
import { MONTH_OPTIONS, subscriptionPrice } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { submitRenewal } from "@/server/actions/subscription";
import { callAction } from "./form";

export type PlanOption = {
  id: string;
  name: string;
  price: number;
  points: string[];
};
type Billing = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  qrisUrl: string;
};

export function RenewalForm({
  plans,
  currentPlanId,
  billing,
}: {
  plans: PlanOption[];
  currentPlanId: string;
  billing: Billing;
}) {
  const [planId, setPlanId] = useState(
    plans.some((p) => p.id === currentPlanId) ? currentPlanId : plans[0]!.id,
  );
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<"transfer" | "qris">(
    billing.accountNumber ? "transfer" : "qris",
  );
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const plan = plans.find((p) => p.id === planId)!;
  const amount = subscriptionPrice(plan.price, months);

  function submit() {
    if (!file) {
      setError("Pilih foto bukti transfer dulu");
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      data.set("planId", planId);
      data.set("months", String(months));
      data.set("method", method);
      data.set("amount", String(amount));
      data.set("file", file);
      const result = await callAction(() => submitRenewal(data));
      if (result.ok) toast.success("Bukti terkirim, kami periksa dulu");
      else setError(result.error);
    });
  }

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 font-semibold">1. Pilih paket</legend>
        <div className="grid gap-3 lg:grid-cols-2">
          {plans.map((p) => (
            <label
              key={p.id}
              className={cn(
                "has-focus-visible:ring-ring/50 flex cursor-pointer gap-3 rounded-lg border p-4 has-focus-visible:ring-[3px]",
                p.id === planId && "border-primary bg-tone-blue-soft",
              )}
            >
              <input
                type="radio"
                name="plan"
                className="accent-primary mt-1 size-4 shrink-0 outline-none"
                checked={p.id === planId}
                onChange={() => setPlanId(p.id)}
              />
              <span className="min-w-0">
                <span className="block font-semibold">{p.name}</span>
                <span className="block tabular-nums">
                  {formatRupiah(p.price)} per bulan
                </span>
                <span className="text-muted-foreground mt-2 block space-y-1 text-sm">
                  {p.points.map((point) => (
                    <span key={point} className="block">
                      {point}
                    </span>
                  ))}
                </span>
              </span>
            </label>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="mb-2 block text-sm font-medium">Lama langganan</span>
          <NativeSelect
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          >
            {MONTH_OPTIONS.map((m) => (
              <NativeSelectOption key={m} value={m}>
                {m === 12 ? "12 bulan (bayar 10 bulan)" : `${m} bulan`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">2. Bayar</legend>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <span className="text-muted-foreground block text-sm">
              Jumlah yang ditransfer
            </span>
            <span className="text-2xl font-bold tabular-nums">
              {formatRupiah(amount)}
            </span>
          </p>
          <CopyButton text={String(amount)}>Salin jumlah</CopyButton>
        </div>
        {billing.accountNumber && billing.qrisUrl && (
          <div className="mt-4 flex gap-2">
            {(["transfer", "qris"] as const).map((m) => (
              <label
                key={m}
                className={cn(
                  "has-focus-visible:ring-ring/50 flex h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium has-focus-visible:ring-[3px]",
                  m === method
                    ? "border-primary bg-tone-blue-soft text-tone-blue-ink"
                    : "hover:bg-secondary",
                )}
              >
                <input
                  type="radio"
                  name="method"
                  className="sr-only"
                  checked={m === method}
                  onChange={() => setMethod(m)}
                />
                {m === "qris" ? "QRIS" : "Transfer bank"}
              </label>
            ))}
          </div>
        )}
        {method === "transfer" ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="min-w-0">
              <span className="block font-medium break-words tabular-nums">
                {billing.bankName} {billing.accountNumber}
              </span>
              <span className="text-muted-foreground text-sm break-words">
                atas nama {billing.accountName}
              </span>
            </p>
            <CopyButton text={billing.accountNumber}>Salin nomor</CopyButton>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- alamat dari env, ukuran tidak diketahui
          <img
            src={billing.qrisUrl}
            alt="QRIS LaundryKu"
            className="mt-4 w-full max-w-72 rounded-lg border"
          />
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 font-semibold">3. Kirim bukti transfer</legend>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => input.current?.click()}
          >
            {file ? "Ganti foto" : "Pilih foto"}
          </Button>
          <span className="text-muted-foreground min-w-0 text-sm break-all">
            {file ? file.name : "JPG, PNG, atau WebP, maksimal 2 MB"}
          </span>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Foto bukti transfer"
          className="hidden"
          onChange={(e) => {
            const next = e.target.files?.[0];
            e.target.value = "";
            if (!next) return;
            const tooBig = next.size > 2 * 1024 * 1024;
            setError(tooBig ? "Ukuran gambar maksimal 2 MB" : "");
            setFile(tooBig ? null : next);
          }}
        />
        <p role="alert" className="text-destructive mt-2 text-sm empty:hidden">
          {error}
        </p>
        <Button
          className="mt-4 w-full sm:w-auto"
          disabled={pending}
          onClick={submit}
        >
          {pending ? "Mengirim…" : "Kirim bukti"}
        </Button>
      </fieldset>
    </div>
  );
}
