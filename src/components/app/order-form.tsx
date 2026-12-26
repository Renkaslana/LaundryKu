"use client";

import { Search, UserPlus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ServiceUnit } from "@/generated/prisma/enums";
import {
  formatDuration,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import {
  allowsFraction,
  billableQty,
  calculateOrder,
  fromHundredths,
  parseDiscount,
  toHundredths,
} from "@/lib/order-calc";
import { orderSchema } from "@/lib/schemas";
import {
  createOrder,
  type CustomerOption,
  searchCustomers,
  updateOrder,
} from "@/server/actions/orders";
import { CustomerDialog } from "./customer-form";
import { callAction } from "./form";

export type OrderService = {
  id: string;
  name: string;
  unit: ServiceUnit;
  price: number;
  /** Perseratus satuan. */
  minQty: number;
  durationHours: number;
};

export type OrderFormValues = {
  customer: CustomerOption | null;
  quantities: Record<string, string>;
  discountType: "amount" | "percent";
  discountValue: string;
  notes: string;
};

const QTY_PATTERN = /^\d{1,4}([.,]\d{1,2})?$/;

export function OrderForm({
  orderId,
  services,
  weightRounding,
  initial,
}: {
  /** undefined = order baru */
  orderId?: string;
  services: OrderService[];
  /** Perseratus kg. */
  weightRounding: number;
  initial: OrderFormValues;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  function update(patch: Partial<OrderFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  const filled = services.filter((s) => values.quantities[s.id]?.trim());
  const lines = filled.flatMap((service) => {
    const text = values.quantities[service.id]!.trim();
    return QTY_PATTERN.test(text) && toHundredths(text) > 0
      ? [{ service, qty: toHundredths(text) }]
      : [];
  });
  const discount = parseDiscount(
    values.discountType,
    values.discountValue.trim(),
  );
  const summary = calculateOrder(
    lines,
    discount ?? { type: "amount", amount: 0 },
    weightRounding,
  );
  const duration = Math.max(0, ...lines.map((l) => l.service.durationHours));

  /** "items.2.qty" -> "qty.<id layanan>" */
  const errorKey = (path: string) => {
    const index = /^items\.(\d+)/.exec(path)?.[1];
    return index ? `qty.${filled[Number(index)]?.id}` : path;
  };

  function showErrors(next: Record<string, string>) {
    setErrors(next);
    requestAnimationFrame(() =>
      document
        .querySelector("[data-error]")
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
  }

  function submit() {
    const parsed = orderSchema.safeParse({
      customerId: values.customer?.id ?? "",
      items: filled.map((s) => ({
        serviceId: s.id,
        qty: values.quantities[s.id],
      })),
      discountType: values.discountType,
      discountValue: values.discountValue,
      notes: values.notes,
    });
    if (!parsed.success) {
      showErrors(
        Object.fromEntries(
          parsed.error.issues
            .toReversed() // pesan pertama per field yang menang
            .map((i) => [errorKey(i.path.join(".")), i.message]),
        ),
      );
      return;
    }
    startTransition(async () => {
      const result = await callAction(() =>
        orderId ? updateOrder(orderId, parsed.data) : createOrder(parsed.data),
      );
      if (result.ok) {
        toast.success(orderId ? "Perubahan tersimpan" : "Order tersimpan");
        // Order baru langsung ditawari bayar sekarang, DP, atau nanti (§7.2).
        router.replace(`/app/orders/${result.id}${orderId ? "" : "?bayar=1"}`);
        return;
      }
      const entries = Object.entries(result.fieldErrors ?? {});
      if (entries.length === 0) toast.error(result.error);
      else {
        showErrors(
          Object.fromEntries(
            entries.map(([key, m]) => [errorKey(key), m?.[0] ?? result.error]),
          ),
        );
      }
    });
  }

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Section title="Pelanggan" error={errors.customerId}>
        <CustomerPicker
          value={values.customer}
          onChange={(customer) => update({ customer })}
        />
      </Section>

      <Section title="Layanan" error={errors.items}>
        <ul className="divide-y rounded-lg border">
          {services.map((service) => (
            <ServiceLine
              key={service.id}
              service={service}
              value={values.quantities[service.id] ?? ""}
              error={errors[`qty.${service.id}`]}
              weightRounding={weightRounding}
              onChange={(qty) =>
                update({
                  quantities: { ...values.quantities, [service.id]: qty },
                })
              }
            />
          ))}
        </ul>
      </Section>

      <Section title="Diskon dan catatan" error={errors.discountValue}>
        <div className="grid grid-cols-[8.5rem_1fr] gap-3">
          <NativeSelect
            aria-label="Jenis diskon"
            value={values.discountType}
            onChange={(e) =>
              update({
                discountType: e.target.value as "amount" | "percent",
                discountValue: "",
              })
            }
          >
            <NativeSelectOption value="amount">Rupiah</NativeSelectOption>
            <NativeSelectOption value="percent">Persen</NativeSelectOption>
          </NativeSelect>
          <Input
            aria-label="Nilai diskon"
            aria-invalid={Boolean(errors.discountValue)}
            inputMode={values.discountType === "amount" ? "numeric" : "decimal"}
            placeholder={
              values.discountType === "amount" ? "Tanpa diskon" : "Contoh: 10"
            }
            value={values.discountValue}
            onChange={(e) => update({ discountValue: e.target.value })}
          />
        </div>
        <Textarea
          aria-label="Catatan"
          rows={2}
          maxLength={500}
          placeholder="Catatan, misalnya: luntur, pisahkan"
          value={values.notes}
          onChange={(e) => update({ notes: e.target.value })}
        />
      </Section>

      {/* Di atas menu bawah pada HP, supaya total selalu terlihat. */}
      <div className="bg-card sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-4 rounded-xl border p-4 shadow-lg md:bottom-4">
        <div className="min-w-0" aria-live="polite">
          <p className="text-xl font-bold tabular-nums">
            {formatRupiah(Math.max(0, summary.total))}
          </p>
          <p className="text-muted-foreground text-sm">
            {summary.discount > 0
              ? `Diskon ${formatRupiah(summary.discount)}`
              : duration > 0
                ? `Selesai dalam ${formatDuration(duration)}`
                : "Isi jumlah layanan"}
          </p>
        </div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending
            ? "Menyimpan…"
            : orderId
              ? "Simpan perubahan"
              : "Simpan order"}
        </Button>
      </div>
    </form>
  );
}

function Section({
  title,
  error,
  children,
}: {
  title: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      data-error={error ? "" : undefined}
      className="bg-card shadow-card space-y-3 rounded-xl border p-4 sm:p-6"
    >
      <h2 className="font-semibold">{title}</h2>
      {children}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-destructive text-sm">
      {children}
    </p>
  );
}

function ServiceLine({
  service,
  value,
  error,
  weightRounding,
  onChange,
}: {
  service: OrderService;
  value: string;
  error?: string;
  weightRounding: number;
  onChange: (qty: string) => void;
}) {
  const unit = UNIT_LABELS[service.unit];
  const text = value.trim();
  const qty = QTY_PATTERN.test(text) ? toHundredths(text) : 0;
  const billed = qty > 0 ? billableQty(qty, service, weightRounding) : 0;
  const [line] = calculateOrder(
    qty > 0 ? [{ service, qty }] : [],
    { type: "amount", amount: 0 },
    weightRounding,
  ).items;

  return (
    <li className="p-3" data-error={error ? "" : undefined}>
      <div className="flex items-center gap-3">
        <label htmlFor={`qty-${service.id}`} className="min-w-0 flex-1">
          <span className="block font-medium break-words">{service.name}</span>
          <span className="text-muted-foreground block text-sm tabular-nums">
            {formatRupiah(service.price)}/{unit}
          </span>
        </label>
        <div className="relative w-32 shrink-0">
          <Input
            id={`qty-${service.id}`}
            className="pr-17 text-right tabular-nums"
            inputMode={allowsFraction(service.unit) ? "decimal" : "numeric"}
            autoComplete="off"
            placeholder="0"
            aria-invalid={Boolean(error)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-2 flex items-center text-sm">
            {unit}
          </span>
        </div>
      </div>
      {line && (
        <p className="mt-1 text-right text-sm tabular-nums">
          {billed !== qty && (
            <span className="text-muted-foreground">
              dihitung {formatQty(fromHundredths(billed))} {unit}
              {billed === service.minQty ? " (minimal)" : ""},{" "}
            </span>
          )}
          <span className="font-semibold">{formatRupiah(line.subtotal)}</span>
        </p>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

function CustomerPicker({
  value,
  onChange,
}: {
  value: CustomerOption | null;
  onChange: (customer: CustomerOption | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<CustomerOption[] | null>(null);
  const [adding, setAdding] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const request = ++latest.current;
    const timer = setTimeout(
      () => {
        searchCustomers(query)
          .then((result) => {
            // Abaikan jawaban lama yang datang belakangan.
            if (request === latest.current) setOptions(result);
          })
          .catch(() => toast.error("Gagal mencari pelanggan"));
      },
      query ? 250 : 0,
    );
    return () => clearTimeout(timer);
  }, [query]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
        <div className="min-w-0">
          <p className="font-medium break-words">{value.name}</p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {value.phone}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Ganti pelanggan"
          onClick={() => onChange(null)}
        >
          <X aria-hidden />
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="relative">
        <Search
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          type="search"
          className="pl-10"
          placeholder="Cari nama atau nomor WhatsApp"
          aria-label="Cari pelanggan"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // Enter di kolom cari tidak boleh menyimpan order.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      </div>
      <ul className="divide-y rounded-lg border" aria-label="Hasil pencarian">
        {options?.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              className="hover:bg-secondary focus-visible:ring-ring/50 flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
              onClick={() => onChange(customer)}
            >
              <span className="min-w-0 break-words">{customer.name}</span>
              <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                {customer.phone}
              </span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="text-primary hover:bg-secondary focus-visible:ring-ring/50 flex min-h-12 w-full items-center gap-2 px-3 py-2 text-left font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
            onClick={() => setAdding(true)}
          >
            <UserPlus className="size-4 shrink-0" aria-hidden />
            Tambah pelanggan baru
          </button>
        </li>
      </ul>
      <CustomerDialog
        open={adding}
        customer={null}
        initialName={/\d/.test(query) ? "" : query}
        onClose={() => setAdding(false)}
        onSaved={(customer) => {
          setAdding(false);
          onChange(customer);
        }}
      />
    </>
  );
}
