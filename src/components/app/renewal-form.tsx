"use client";

import { Check } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Segmented } from "@/components/ui/segmented";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { formatDate, formatRupiah } from "@/lib/format";
import {
  MONTH_OPTIONS,
  renewedEnd,
  subscriptionPrice,
} from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { submitRenewal } from "@/server/actions/subscription";
import { callAction } from "./form";
import { useUnsaved } from "./unsaved";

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

/** Yang menentukan tanggal berakhir baru, lihat `renewedEnd()`. */
type Current = {
  planId: string;
  status: SubscriptionStatus;
  endsAt: Date;
  price: number;
};

const MAX_BYTES = 2 * 1024 * 1024;

/** Tiga langkah; yang berikutnya terbuka setelah yang sebelumnya selesai, dan semuanya bisa diubah lagi. */
export function RenewalForm({
  plans,
  current,
  billing,
  now,
}: {
  plans: PlanOption[];
  current: Current | null;
  billing: Billing;
  now: Date;
}) {
  const [planId, setPlanId] = useState(
    plans.find((p) => p.id === current?.planId)?.id ?? plans[0]!.id,
  );
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState<"transfer" | "qris">(
    billing.accountNumber ? "transfer" : "qris",
  );
  const [step, setStep] = useState(1);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  useUnsaved(photo !== null);
  const input = useRef<HTMLInputElement>(null);
  const plan = plans.find((p) => p.id === planId)!;
  const amount = subscriptionPrice(plan.price, months);
  const until = renewedEnd({
    status: current?.status ?? "expired",
    endsAt: current?.endsAt ?? now,
    oldPrice: current?.price ?? 0,
    newPrice: plan.price,
    months,
    now,
  });

  const url = photo?.url;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  function submit() {
    if (!photo) {
      setError("Pilih foto bukti transfer dulu");
      return;
    }
    startTransition(async () => {
      const data = new FormData();
      data.set("planId", planId);
      data.set("months", String(months));
      data.set("method", method);
      data.set("amount", String(amount));
      data.set("file", photo.file);
      const result = await callAction(() => submitRenewal(data));
      if (result.ok) toast.success("Bukti terkirim, kami periksa dulu");
      else setError(result.error);
    });
  }

  const summary = (
    <dl className="space-y-3 tabular-nums">
      <Line label="Paket">{plan.name}</Line>
      <Line label="Lama">{months} bulan</Line>
      <Line label="Berlaku sampai">{formatDate(until)}</Line>
      <div className="flex items-baseline justify-between gap-4 border-t pt-3">
        <dt className="font-semibold">Jumlah</dt>
        <dd className="text-xl font-bold">{formatRupiah(amount)}</dd>
      </div>
      <p className="text-muted-foreground text-sm">
        Tanggalnya perkiraan jika bukti diterima hari ini. Sisa hari Anda sudah
        dihitung.
      </p>
    </dl>
  );

  return (
    <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="bg-card shadow-card divide-y rounded-xl border">
        <Step number={1} title="Pilih paket" step={step}>
          <fieldset>
            <legend className="sr-only">Paket</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {plans.map((p) => (
                <label
                  key={p.id}
                  className={cn(
                    "has-focus-visible:ring-ring/50 flex cursor-pointer gap-3 rounded-lg border p-4 has-focus-visible:ring-[3px]",
                    p.id === planId
                      ? "border-primary bg-selected"
                      : "hover:bg-secondary/70",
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
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              Lama langganan
            </span>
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
          <div className="border-t pt-4 lg:hidden">{summary}</div>
          {step === 1 && (
            <Button className="max-sm:w-full" onClick={() => setStep(2)}>
              Lanjut bayar
            </Button>
          )}
        </Step>

        <Step number={2} title="Bayar" step={step}>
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
            <Segmented
              label="Cara bayar"
              value={method}
              onValueChange={setMethod}
              options={[
                { value: "transfer", label: "Transfer bank" },
                { value: "qris", label: "QRIS" },
              ]}
            />
          )}
          {method === "transfer" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="min-w-0">
                <span className="block font-semibold break-words tabular-nums">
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
              className="w-full max-w-72 rounded-lg border"
            />
          )}
          {step === 2 && (
            <Button className="max-sm:w-full" onClick={() => setStep(3)}>
              Sudah bayar
            </Button>
          )}
        </Step>

        <Step number={3} title="Kirim bukti transfer" step={step}>
          <div className="flex flex-wrap items-center gap-4">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element -- pratinjau dari perangkat pengguna
              <img
                src={photo.url}
                alt="Bukti yang dipilih"
                className="bg-secondary h-32 w-24 rounded-lg border object-contain"
              />
            )}
            <div className="min-w-0 space-y-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => input.current?.click()}
              >
                {photo ? "Ganti foto" : "Pilih foto"}
              </Button>
              <p className="text-muted-foreground text-sm break-all">
                {photo ? photo.file.name : "JPG, PNG, atau WebP, maksimal 2 MB"}
              </p>
            </div>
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
              const tooBig = next.size > MAX_BYTES;
              setError(tooBig ? "Ukuran gambar maksimal 2 MB" : "");
              setPhoto(
                tooBig ? null : { file: next, url: URL.createObjectURL(next) },
              );
            }}
          />
          <p role="alert" className="text-destructive text-sm empty:hidden">
            {error}
          </p>
          <Button className="max-sm:w-full" disabled={pending} onClick={submit}>
            {pending ? "Mengirim…" : "Kirim bukti"}
          </Button>
        </Step>
      </div>

      <aside
        aria-label="Ringkasan"
        className="bg-card shadow-card sticky top-6 rounded-xl border p-5 max-lg:hidden"
      >
        <h3 className="mb-4 font-bold">Ringkasan</h3>
        {summary}
      </aside>
    </div>
  );
}

function Step({
  number,
  title,
  step,
  children,
}: {
  number: number;
  title: string;
  /** Langkah terjauh yang sudah terbuka. */
  step: number;
  children: ReactNode;
}) {
  const open = number <= step;
  const done = number < step;
  const heading = useRef<HTMLHeadingElement>(null);
  const isNewest = number === step && step > 1;
  // Tombol yang membuka langkah ini hilang, jadi fokusnya pindah ke sini.
  useEffect(() => {
    if (isNewest) heading.current?.focus();
  }, [isNewest]);
  return (
    <section className="p-4 lg:p-5">
      <h3
        ref={heading}
        tabIndex={-1}
        className={cn(
          "flex items-center gap-3 font-bold outline-none",
          !open && "text-muted-foreground",
        )}
      >
        <span
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-full text-sm tabular-nums",
            open ? "bg-primary text-primary-foreground" : "bg-secondary",
          )}
        >
          {done ? <Check className="size-4" aria-hidden /> : number}
        </span>
        {title}
      </h3>
      {open && <div className="mt-4 space-y-4">{children}</div>}
    </section>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}
