"use client";

import { Search, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/ui/motion";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { PAYMENT_LABELS } from "@/lib/payment";
import { formatRupiah } from "@/lib/format";
import {
  nextStatuses,
  STATUS_ACTIONS,
  STATUS_FLOW,
  STATUS_LABELS,
} from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { changeOrderStatus } from "@/server/actions/orders";
import { callAction } from "./form";
import { DateFilter } from "./date-filter";
import { EmptyState } from "./page-header";
import { PaymentLabel } from "./payment-badge";
import { StatusBadge } from "./status-badge";

export type OrderRow = {
  id: string;
  code: string;
  customerName: string;
  summary: string;
  total: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** Mis. "Selesai 28 Des 10.00" */
  timing: string;
  late: boolean;
};

export type OrderFilters = {
  q: string;
  status: OrderStatus | "";
  pay: PaymentStatus | "";
  from: string;
  to: string;
};

export function OrdersManager({
  orders,
  filters,
  counts,
  page,
  pageCount,
  total,
}: {
  orders: OrderRow[];
  filters: OrderFilters;
  counts: Partial<Record<OrderStatus, number>>;
  page: number;
  pageCount: number;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Pilihan yang sudah tidak tampil (ganti filter/halaman) tidak ikut diproses.
  const selected = orders.filter((o) => selectedIds.includes(o.id));
  const actions = selected
    .map((o) => nextStatuses(o.status))
    .reduce<OrderStatus[] | null>(
      (common, next) =>
        common ? common.filter((s) => next.includes(s)) : next,
      null,
    );
  const selectable = orders.filter((o) => nextStatuses(o.status).length > 0);

  function hrefFor(patch: Partial<OrderFilters>, nextPage = 1) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, ...patch })) {
      if (value) params.set(key, value);
    }
    if (nextPage > 1) params.set("page", String(nextPage));
    return params.size ? `/app/orders?${params}` : "/app/orders";
  }
  const go = (href: string) => startTransition(() => router.replace(href));

  function search(q: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(hrefFor({ q: q.trim() })), 300);
  }

  function apply(to: OrderStatus) {
    startTransition(async () => {
      const result = await callAction(() =>
        changeOrderStatus(
          selected.map((o) => o.id),
          to,
        ),
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${selected.length} order menjadi ${STATUS_LABELS[to]}`);
      setSelectedIds([]);
    });
  }

  const allCount = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <>
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            className="bg-card pl-10"
            placeholder="Cari kode nota atau nama"
            aria-label="Cari order"
            defaultValue={filters.q}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <nav
          aria-label="Filter status"
          className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0"
        >
          {(["", ...STATUS_FLOW, "cancelled"] as const).map((status) => (
            <Link
              key={status}
              href={hrefFor({ status })}
              replace
              scroll={false}
              aria-current={filters.status === status ? "true" : undefined}
              className={cn(
                "flex h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium",
                filters.status === status
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card hover:bg-secondary",
              )}
            >
              {status ? STATUS_LABELS[status] : "Semua"}
              <span className="tabular-nums opacity-80">
                {status ? (counts[status] ?? 0) : allCount}
              </span>
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-end gap-3">
          <label className="w-full text-sm sm:w-44">
            <span className="text-muted-foreground mb-1 block">Pembayaran</span>
            <NativeSelect
              className="bg-card"
              value={filters.pay}
              onChange={(e) =>
                go(hrefFor({ pay: e.target.value as PaymentStatus | "" }))
              }
            >
              <NativeSelectOption value="">Semua</NativeSelectOption>
              {Object.entries(PAYMENT_LABELS).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <DateFilter
            label="Dari"
            value={filters.from}
            max={filters.to}
            onChange={(from) => go(hrefFor({ from }))}
          />
          <DateFilter
            label="Sampai"
            value={filters.to}
            min={filters.from}
            onChange={(to) => go(hrefFor({ to }))}
          />
          {(filters.from || filters.to) && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hapus filter tanggal"
              onClick={() => go(hrefFor({ from: "", to: "" }))}
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      </div>

      <div
        aria-busy={pending}
        className="transition-opacity aria-busy:opacity-60"
      >
        <div className="text-muted-foreground mb-1 flex min-h-11 items-center justify-between text-sm">
          <p role="status" className="tabular-nums">
            {total} order
          </p>
          {selectable.length > 0 && (
            <button
              type="button"
              className="text-primary min-h-11 font-medium"
              onClick={() =>
                setSelectedIds(
                  selected.length === selectable.length
                    ? []
                    : selectable.map((o) => o.id),
                )
              }
            >
              {selected.length === selectable.length
                ? "Batal pilih"
                : "Pilih semua"}
            </button>
          )}
        </div>

        {orders.length === 0 ? (
          <EmptyState title="Tidak ada order">
            Tidak ada order yang cocok dengan pencarian atau filter ini.
          </EmptyState>
        ) : (
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
            {orders.map((order) => (
              <li key={order.id} className="hover:bg-secondary/60 flex">
                <label className="flex w-12 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    className="accent-primary size-5"
                    aria-label={`Pilih ${order.code}`}
                    disabled={nextStatuses(order.status).length === 0}
                    checked={selectedIds.includes(order.id)}
                    onChange={(e) =>
                      setSelectedIds((ids) =>
                        e.target.checked
                          ? [...ids, order.id]
                          : ids.filter((id) => id !== order.id),
                      )
                    }
                  />
                </label>
                <Link
                  href={`/app/orders/${order.id}`}
                  className="focus-visible:ring-ring/50 min-w-0 flex-1 space-y-1 py-3 pr-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                >
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0 font-semibold break-words">
                      {order.customerName}
                    </span>
                    <StatusBadge status={order.status} />
                  </span>
                  <span className="flex justify-between gap-3 text-sm">
                    <span className="text-muted-foreground min-w-0 truncate">
                      {order.summary}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatRupiah(order.total)}
                    </span>
                  </span>
                  <span className="text-muted-foreground flex flex-wrap justify-between gap-x-3 text-sm tabular-nums">
                    <span>
                      {order.code}
                      <span className={cn(order.late && "text-destructive")}>
                        {" · "}
                        {order.late
                          ? order.timing.replace("Estimasi", "Lewat")
                          : order.timing}
                      </span>
                    </span>
                    {order.status !== "cancelled" && (
                      <PaymentLabel status={order.paymentStatus} />
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pageCount > 1 && (
          <div className="mt-4 flex items-center justify-between gap-4">
            <Button
              variant="outline"
              disabled={page <= 1 || pending}
              onClick={() => go(hrefFor({}, page - 1))}
            >
              Sebelumnya
            </Button>
            <span className="text-muted-foreground text-sm tabular-nums">
              Halaman {page} dari {pageCount}
            </span>
            <Button
              variant="outline"
              disabled={page >= pageCount || pending}
              onClick={() => go(hrefFor({}, page + 1))}
            >
              Berikutnya
            </Button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {selected.length > 0 && (
          <SlideUp className="bg-card sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mt-4 flex flex-wrap items-center gap-2 rounded-xl border p-3 shadow-lg md:bottom-4">
            <p className="mr-auto px-1 text-sm font-medium tabular-nums">
              {selected.length} dipilih
            </p>
            {actions?.length ? (
              actions.map((to, i) => (
                <Button
                  key={to}
                  variant={i === 0 ? "default" : "outline"}
                  disabled={pending}
                  onClick={() => apply(to)}
                >
                  {STATUS_ACTIONS[to]}
                </Button>
              ))
            ) : (
              <p className="text-muted-foreground text-sm">
                Pilih order dengan status yang sama
              </p>
            )}
          </SlideUp>
        )}
      </AnimatePresence>
    </>
  );
}
