"use client";

import { Plus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { QtyInput } from "@/components/ui/qty-input";
import { SearchInput } from "@/components/ui/search-input";
import { Segmented } from "@/components/ui/segmented";
import { Textarea } from "@/components/ui/textarea";
import type { ServiceUnit } from "@/generated/prisma/enums";
import { formatQty, formatRupiah, UNIT_LABELS } from "@/lib/format";
import {
  allowsFraction,
  billableQty,
  calculateOrder,
  fromHundredths,
  parseDiscount,
  toHundredths,
} from "@/lib/order-calc";
import { estimateText } from "@/lib/order-timing";
import { orderSchema } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import {
  createOrder,
  type CustomerOption,
  searchCustomers,
  updateOrder,
} from "@/server/actions/orders";
import { CustomerDialog } from "./customer-form";
import { QTY_PATTERN } from "@/lib/qty";
import { callAction } from "./form";
import { useUnsaved } from "./unsaved";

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

export function OrderForm({
  orderId,
  services,
  weightRounding,
  startAt,
  initial,
}: {
  /** undefined = order baru */
  orderId?: string;
  services: OrderService[];
  /** Perseratus kg. */
  weightRounding: number;
  /** Waktu order masuk (ms), untuk menghitung estimasi selesai. */
  startAt: number;
  initial: OrderFormValues;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();
  const [withDiscount, setWithDiscount] = useState(
    initial.discountValue !== "",
  );
  const [withNotes, setWithNotes] = useState(initial.notes !== "");

  function update(patch: Partial<OrderFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors({});
  }

  // Bandingkan isinya: mengetik lalu menghapus lagi bukan perubahan.
  const snapshot = ({ customer, quantities, ...rest }: OrderFormValues) =>
    JSON.stringify([
      customer?.id,
      services.map((s) => quantities[s.id]?.trim() ?? ""),
      rest,
    ]);
  useUnsaved(snapshot(values) !== snapshot(initial));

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

  /** `payNow` membuka pembayaran setelah order baru tersimpan. */
  function submit(payNow: boolean) {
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
        router.replace(`/app/orders/${result.id}${payNow ? "?bayar=1" : ""}`);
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

  const shownLines = lines.map(({ service, qty }, index) => ({
    service,
    billed: billableQty(qty, service, weightRounding),
    subtotal: summary.items[index]!.subtotal,
  }));

  return (
    <form
      noValidate
      // HP: panel total menempel di dasar layar, jadi jarak bawah <main> ditiadakan.
      className="gap-4 max-lg:flex max-lg:grow max-lg:flex-col max-md:-mb-28 md:max-lg:-mb-12 lg:grid lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_22.5rem]"
      onSubmit={(e) => {
        // Form di dialog pelanggan juga sampai ke sini lewat pohon React.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        submit(!orderId);
      }}
      onKeyDown={focusNextOnEnter}
    >
      <div className="space-y-4">
        <section
          aria-label="Pelanggan"
          data-error={errors.customerId ? "" : undefined}
          className="bg-card rounded-xl border p-4"
        >
          <CustomerPicker
            value={values.customer}
            onChange={(customer) => update({ customer })}
          />
          <ErrorText>{errors.customerId}</ErrorText>
        </section>

        <section
          aria-labelledby="judul-layanan"
          data-error={errors.items ? "" : undefined}
          className="bg-card overflow-hidden rounded-xl border"
        >
          <h2
            id="judul-layanan"
            className="border-b px-4 py-3 font-bold max-md:sr-only"
          >
            Layanan
          </h2>
          {errors.items && (
            <div className="px-4 pb-3">
              <ErrorText>{errors.items}</ErrorText>
            </div>
          )}
          <ul className="divide-y">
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
        </section>
      </div>

      {/* Laptop: ringkasan di kanan. HP: isinya ikut alur form, hanya totalnya yang menempel. */}
      <aside
        aria-label="Ringkasan"
        className="lg:bg-card max-lg:contents lg:sticky lg:top-7 lg:rounded-xl lg:border"
      >
        <div className="space-y-3 lg:p-5 lg:pb-4">
          <h2 className="font-bold max-lg:hidden">Ringkasan</h2>
          {shownLines.length > 0 ? (
            <ul className="space-y-3 max-lg:hidden">
              {shownLines.map(({ service, billed, subtotal }) => (
                <li
                  key={service.id}
                  className="flex justify-between gap-4 tabular-nums"
                >
                  <div className="min-w-0">
                    <p className="break-words">{service.name}</p>
                    <p className="text-muted-foreground text-sm">
                      {formatQty(fromHundredths(billed))}{" "}
                      {UNIT_LABELS[service.unit]} ×{" "}
                      {formatRupiah(service.price)}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">
                    {formatRupiah(subtotal)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm max-lg:hidden">
              Pilih layanan di sebelah kiri.
            </p>
          )}
          <div className="flex flex-wrap gap-x-2 lg:flex-col lg:items-start">
            {!withDiscount && (
              <AddButton onClick={() => setWithDiscount(true)}>
                Diskon
              </AddButton>
            )}
            {!withNotes && (
              <AddButton onClick={() => setWithNotes(true)}>Catatan</AddButton>
            )}
          </div>
          {withDiscount && (
            <div
              className="bg-card space-y-2 rounded-xl max-lg:border max-lg:p-4"
              data-error={errors.discountValue ? "" : undefined}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Diskon</p>
                <button
                  type="button"
                  className="text-primary-strong -my-2 min-h-11 text-sm font-semibold underline-offset-4 hover:underline"
                  onClick={() => {
                    setWithDiscount(false);
                    update({ discountValue: "" });
                  }}
                >
                  Hapus
                </button>
              </div>
              <Segmented
                label="Jenis diskon"
                value={values.discountType}
                onValueChange={(discountType) =>
                  update({ discountType, discountValue: "" })
                }
                options={DISCOUNT_TYPES}
              />
              {values.discountType === "amount" ? (
                <MoneyInput
                  key="amount"
                  autoFocus={!initial.discountValue}
                  aria-label="Nilai diskon, rupiah"
                  aria-invalid={Boolean(errors.discountValue)}
                  value={values.discountValue}
                  onValueChange={(discountValue) => update({ discountValue })}
                />
              ) : (
                <Input
                  key="percent"
                  autoFocus
                  aria-label="Nilai diskon, persen"
                  aria-invalid={Boolean(errors.discountValue)}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Contoh: 10"
                  value={values.discountValue}
                  onChange={(e) => update({ discountValue: e.target.value })}
                />
              )}
              <ErrorText>{errors.discountValue}</ErrorText>
            </div>
          )}
          {withNotes && (
            <label className="bg-card block space-y-2 rounded-xl max-lg:border max-lg:p-4">
              <span className="block text-sm font-semibold">Catatan</span>
              <Textarea
                autoFocus={!initial.notes}
                rows={2}
                maxLength={500}
                placeholder="Misalnya: luntur, pisahkan"
                value={values.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
          )}
        </div>

        <div className="max-lg:bg-card space-y-3 border-t max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:mt-auto max-lg:p-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))] max-md:-mx-4 md:max-lg:-mx-6 lg:p-5">
          <div className="flex items-end justify-between gap-4 lg:items-baseline">
            <p className="text-muted-foreground min-w-0 text-sm lg:hidden">
              {duration > 0
                ? estimateText(startAt, duration)
                : "Pilih layanan dulu"}
            </p>
            <p className="font-bold max-lg:sr-only">Total</p>
            <p
              aria-live="polite"
              className="shrink-0 text-2xl leading-none font-bold tracking-tight tabular-nums"
            >
              {formatRupiah(Math.max(0, summary.total))}
            </p>
          </div>
          {summary.discount > 0 && (
            <p className="text-muted-foreground text-sm tabular-nums">
              Sudah dipotong diskon {formatRupiah(summary.discount)}
            </p>
          )}
          {duration > 0 && (
            <p className="text-muted-foreground text-sm max-lg:hidden">
              {estimateText(startAt, duration)}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending
              ? "Menyimpan…"
              : orderId
                ? "Simpan perubahan"
                : "Simpan dan terima bayaran"}
          </Button>
          {!orderId && (
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={pending}
              onClick={() => submit(false)}
            >
              Simpan, bayar nanti
            </Button>
          )}
        </div>
      </aside>
    </form>
  );
}

const DISCOUNT_TYPES = [
  { value: "amount", label: "Rupiah" },
  { value: "percent", label: "Persen" },
] as const;

function AddButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="text-primary-strong px-2 lg:-ml-2"
      onClick={onClick}
    >
      <Plus aria-hidden />
      {children}
    </Button>
  );
}

/**
 * Enter pindah ke isian berikutnya. Bawaan browser akan langsung menyimpan order, padahal
 * menyimpan juga mengirim WhatsApp ke pelanggan.
 */
function focusNextOnEnter(event: KeyboardEvent<HTMLFormElement>) {
  const { target, currentTarget: form } = event;
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  if (!(target instanceof HTMLInputElement) || !form.contains(target)) return;
  event.preventDefault();
  const fields = [
    ...form.querySelectorAll<HTMLElement>(
      "input, select, textarea, button[type=submit]",
    ),
  ];
  fields[fields.indexOf(target) + 1]?.focus();
}

function ErrorText({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-destructive mt-2 text-sm">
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

  // Kg diketik, jadi isian dibuka kosong. Satuan lain langsung 1.
  const byWeight = allowsFraction(service.unit);
  const [opened, setOpened] = useState(false);
  const chosen = value !== "" || opened;

  return (
    <li
      className={cn("px-4 py-3", chosen && "bg-selected")}
      data-error={error ? "" : undefined}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{service.name}</p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {formatRupiah(service.price)}/{unit}
          </p>
        </div>
        {line && (
          <p className="font-semibold tabular-nums max-md:hidden lg:max-xl:hidden">
            {formatRupiah(line.subtotal)}
          </p>
        )}
        {chosen ? (
          <QtyInput
            label={service.name}
            unit={unit}
            decimal={byWeight}
            step={byWeight ? weightRounding : 100}
            autoFocus={opened}
            aria-invalid={Boolean(error)}
            value={value}
            onValueChange={onChange}
          />
        ) : (
          <Button
            type="button"
            variant="outline"
            aria-label={`Tambah ${service.name}`}
            onClick={() => {
              setOpened(true);
              if (!byWeight) onChange("1");
            }}
          >
            <Plus aria-hidden />
            Tambah
          </Button>
        )}
      </div>
      {line && billed !== qty && (
        <p className="text-muted-foreground mt-1 text-right text-sm tabular-nums">
          Dihitung {formatQty(fromHundredths(billed))} {unit}
          {billed === service.minQty && " (minimal)"}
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
      <div className="flex items-center gap-3">
        <Avatar name={value.name} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{value.name}</p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {value.phone}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-label={`Ganti pelanggan ${value.name}`}
          onClick={() => onChange(null)}
        >
          Ganti
        </Button>
      </div>
    );
  }

  const row =
    "hover:bg-selected focus-visible:ring-ring/50 flex min-h-12 w-full items-center gap-3 rounded-md px-3 py-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-inset";
  return (
    <>
      <SearchInput
        label="Cari nama atau nomor HP"
        value={query}
        onValueChange={setQuery}
      />
      {!query && options && options.length > 0 && (
        <p className="text-muted-foreground mt-3 px-3 text-sm">
          Terakhir order
        </p>
      )}
      <ul className="-mb-2 pt-1" aria-label="Pilihan pelanggan">
        {options?.map((customer) => (
          <li key={customer.id}>
            <button
              type="button"
              className={cn(row, "justify-between")}
              onClick={() => onChange(customer)}
            >
              <span className="min-w-0 font-semibold break-words">
                {customer.name}
              </span>
              <span className="text-muted-foreground shrink-0 text-sm tabular-nums">
                {customer.phone}
              </span>
            </button>
          </li>
        ))}
        {query && options?.length === 0 && (
          <li className="text-muted-foreground px-3 py-2 text-sm">
            Tidak ada pelanggan yang cocok.
          </li>
        )}
        <li>
          <button
            type="button"
            className={cn(row, "text-primary-strong font-semibold")}
            onClick={() => setAdding(true)}
          >
            <UserPlus className="size-5 shrink-0" aria-hidden />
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
