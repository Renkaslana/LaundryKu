"use client";

import { ListChecks, Plus, SlidersHorizontal } from "lucide-react";
import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { type Column, DataList } from "@/components/ui/data-list";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SlideUp } from "@/components/ui/motion";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { TabNav } from "@/components/ui/tab-nav";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { formatDay, formatRupiah } from "@/lib/format";
import {
  NO_FILTERS,
  ORDER_TABS,
  ORDER_VIEWS,
  type OrderFilters,
  ordersHref,
  type OrderView,
} from "@/lib/order-list";
import {
  nextStatuses,
  STATUS_ACTIONS,
  STATUS_LABELS,
} from "@/lib/order-status";
import { PAYMENT_LABELS } from "@/lib/payment";
import { statusEffects, type StatusTarget } from "@/lib/status-effects";
import { changeOrderStatus } from "@/server/actions/orders";
import { DateFilter } from "./date-filter";
import { callAction } from "./form";
import { ORDER_COLUMNS, type OrderRow } from "./order-columns";
import { type OrderDetailView, OrderDrawer } from "./order-detail";
import { PageHeader } from "./page-header";

export function OrdersManager({
  rows,
  notifyDone,
  waDown,
  canWrite,
  canCreate,
  opened,
  filters,
  counts,
  page,
  pageCount,
  total,
}: {
  rows: OrderRow[];
  /** Menandai selesai mengirim WhatsApp ke pelanggan. */
  notifyDone: boolean;
  /** Nomor WhatsApp laundry terputus. */
  waDown: boolean;
  canWrite: boolean;
  canCreate: boolean;
  /** Order yang panelnya terbuka (?order=). */
  opened: OrderDetailView | null;
  filters: OrderFilters;
  counts: Partial<Record<OrderStatus, number>>;
  page: number;
  pageCount: number;
  total: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q);
  const [filtering, setFiltering] = useState(false);
  /** Di HP kotak centang baru muncul setelah "Pilih beberapa order". */
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<OrderStatus | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Pilihan yang sudah tidak tampil (ganti filter/halaman) tidak ikut diproses.
  const selected = rows.filter((o) => selectedIds.includes(o.id));
  const actions = selected
    .map((o) => nextStatuses(o.status))
    .reduce<OrderStatus[] | null>(
      (common, next) =>
        common ? common.filter((s) => next.includes(s)) : next,
      null,
    );
  const selectable = canWrite
    ? rows.filter((o) => nextStatuses(o.status).length > 0)
    : [];
  const allSelected =
    selectable.length > 0 && selected.length === selectable.length;

  const hrefFor = (patch: Partial<OrderFilters>, nextPage = 1) =>
    ordersHref({ ...filters, ...patch }, nextPage);
  const go = (href: string) => startTransition(() => router.replace(href));

  function search(q: string) {
    setQuery(q);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(hrefFor({ q: q.trim() })), 300);
  }
  function reset(patch: Partial<OrderFilters>) {
    clearTimeout(timer.current);
    if (patch.q === "") setQuery("");
    go(hrefFor(patch));
  }

  const targets = selected.map((o) => ({
    ...o,
    notify: notifyDone && !o.waOptOut,
  }));

  /** Tanya dulu jika akibatnya tidak bisa ditarik: pesan terkirim atau cucian belum lunas. */
  function request(to: OrderStatus) {
    const { messages, unpaid } = statusEffects(targets, to);
    if (messages > 0 || unpaid.length > 0) setConfirming(to);
    else apply(to, selected);
  }

  function apply(to: OrderStatus, chosen: OrderRow[]) {
    startTransition(async () => {
      const result = await callAction(() =>
        changeOrderStatus(
          chosen.map((o) => o.id),
          to,
        ),
      );
      setConfirming(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${chosen.length} order menjadi ${STATUS_LABELS[to]}`);
      // Yang tidak ikut diproses tetap terpilih supaya bisa ditindaklanjuti.
      const done = new Set(chosen.map((o) => o.id));
      setSelectedIds((ids) => ids.filter((id) => !done.has(id)));
    });
  }

  const toggleAll = () =>
    setSelectedIds(allSelected ? [] : selectable.map((o) => o.id));

  const countOf = (view: OrderView) =>
    ORDER_VIEWS[view].statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);
  // "Diambil" dan "Dibatalkan" adalah bagian dari Riwayat; "Semua" hanya muncul jika dipilih.
  const activeTab =
    filters.status === "picked_up" || filters.status === "cancelled"
      ? "history"
      : filters.status;
  const tabs: OrderView[] =
    activeTab === "all" ? [...ORDER_TABS, "all"] : [...ORDER_TABS];

  const active = [
    activeTab === filters.status ? "" : ORDER_VIEWS[filters.status].label,
    filters.late && "Lewat estimasi",
    filters.pay && PAYMENT_LABELS[filters.pay],
    filters.from && filters.from === filters.to
      ? `Masuk ${formatDay(filters.from)}`
      : [
          filters.from && `Sejak ${formatDay(filters.from)}`,
          filters.to && `Sampai ${formatDay(filters.to)}`,
        ]
          .filter(Boolean)
          .join(", "),
  ].filter(Boolean);

  const createButton = (
    <Button asChild>
      <Link href="/app/orders/create">
        <Plus aria-hidden />
        Order baru
      </Link>
    </Button>
  );
  const filterButton = (className: string) => (
    <Button
      variant="outline"
      className={className}
      onClick={() => setFiltering(true)}
    >
      <SlidersHorizontal aria-hidden />
      Filter{active.length > 0 && ` (${active.length})`}
    </Button>
  );

  const columns: Column<OrderRow>[] = [
    {
      key: "pilih",
      header: (
        <label className="-m-3 flex size-11 cursor-pointer items-center justify-center">
          <Checkbox
            aria-label="Pilih semua order di halaman ini"
            checked={allSelected || (selected.length > 0 && "indeterminate")}
            disabled={selectable.length === 0}
            onCheckedChange={toggleAll}
          />
        </label>
      ),
      card: selecting ? "lead" : "none",
      className: "w-14",
      cell: (order) => (
        // Di HP seluruh kartu menjadi area sentuhnya.
        <label className="-m-3 flex size-11 cursor-pointer items-center justify-center max-lg:after:absolute max-lg:after:inset-0">
          <Checkbox
            aria-label={`Pilih ${order.code}`}
            disabled={!selectable.includes(order)}
            checked={selectedIds.includes(order.id)}
            onCheckedChange={(on) =>
              setSelectedIds((ids) =>
                on ? [...ids, order.id] : ids.filter((id) => id !== order.id),
              )
            }
          />
        </label>
      ),
    },
    ...ORDER_COLUMNS,
  ];

  const filtered = active.length > 0 || filters.q !== "";
  const elsewhere = ORDER_TABS.filter(
    (tab) => tab !== "" && tab !== activeTab && countOf(tab) > 0,
  );

  return (
    <>
      <PageHeader
        title="Order"
        action={
          <>
            {canCreate && <div className="max-md:hidden">{createButton}</div>}
            {filterButton("md:hidden")}
          </>
        }
      />
      <div className="space-y-3 md:space-y-4">
        <div className="flex gap-3">
          <SearchInput
            className="md:max-w-md"
            label="Cari nama, nomor HP, atau nota"
            value={query}
            onValueChange={search}
          />
          {filterButton("max-md:hidden")}
        </div>
        <TabNav
          replace
          fit
          label="Tahap order"
          className="max-md:-mx-4"
          items={tabs.map((tab) => ({
            href: hrefFor({ status: tab }),
            label: ORDER_VIEWS[tab].label,
            count: countOf(tab),
            active: tab === activeTab,
          }))}
        />
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 text-sm">
            <p role="status">
              Filter: <span className="font-semibold">{active.join(", ")}</span>
            </p>
            <button
              type="button"
              className="text-primary-strong min-h-11 font-semibold underline-offset-4 hover:underline"
              onClick={() =>
                reset({
                  ...NO_FILTERS,
                  q: filters.q,
                  status: activeTab === "all" ? "" : activeTab,
                })
              }
            >
              Hapus filter
            </button>
          </div>
        )}

        <div
          aria-busy={pending}
          className="transition-opacity aria-busy:opacity-60"
        >
          <DataList
            label="Daftar order"
            columns={columns}
            rows={rows}
            rowKey={(order) => order.id}
            // Laptop: panel di samping daftar. HP: halaman sendiri.
            hrefFor={(order, view) =>
              view === "table"
                ? ordersHref(filters, page, order.id)
                : selecting
                  ? undefined
                  : `/app/orders/${order.id}`
            }
            isSelected={(order) =>
              order.id === opened?.id || selectedIds.includes(order.id)
            }
            empty={
              filtered ? (
                <EmptyState
                  framed={false}
                  title={`Tidak ada order ${ORDER_VIEWS[activeTab].label.toLowerCase()} yang cocok`}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      {elsewhere.map((tab) => (
                        <Button key={tab} asChild variant="outline">
                          <Link href={hrefFor({ status: tab })} replace>
                            {countOf(tab)} di {ORDER_VIEWS[tab].label}
                          </Link>
                        </Button>
                      ))}
                      {elsewhere.length === 0 && (
                        <Button
                          variant="outline"
                          onClick={() => reset(NO_FILTERS)}
                        >
                          Hapus pencarian dan filter
                        </Button>
                      )}
                    </div>
                  }
                >
                  {elsewhere.length > 0
                    ? "Yang cocok ada di tahap lain."
                    : "Coba kata lain, atau hapus filternya."}
                </EmptyState>
              ) : (
                <EmptyState
                  framed={false}
                  title={
                    activeTab === ""
                      ? "Tidak ada cucian yang sedang berjalan"
                      : `Tidak ada order ${ORDER_VIEWS[activeTab].label.toLowerCase()}`
                  }
                  action={activeTab === "" && canCreate && createButton}
                >
                  {activeTab === "" && canCreate
                    ? "Catat cucian yang masuk. Total dan estimasi selesai dihitung otomatis."
                    : "Order akan muncul di sini saat statusnya berubah."}
                </EmptyState>
              )
            }
          />
          <p className="text-muted-foreground mt-3 text-sm tabular-nums">
            {total} order
          </p>
          <Pagination
            page={page}
            pageCount={pageCount}
            onPage={(next) => {
              go(hrefFor({}, next));
              window.scrollTo({ top: 0 });
            }}
          />
        </div>

        <AnimatePresence>
          {(selecting || selected.length > 0) && (
            <SlideUp className="bg-card shadow-pop sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mt-4 flex flex-wrap items-center gap-2 rounded-xl border p-3 md:bottom-4">
              <p
                role="status"
                className="mr-auto px-1 text-sm font-semibold tabular-nums"
              >
                {selected.length > 0
                  ? `${selected.length} dipilih`
                  : "Pilih order"}
              </p>
              {selecting && selectable.length > 0 && (
                <Button
                  variant="ghost"
                  className="lg:hidden"
                  onClick={toggleAll}
                >
                  {allSelected ? "Kosongkan" : "Pilih semua"}
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={() => {
                  setSelecting(false);
                  setSelectedIds([]);
                }}
              >
                Batal
              </Button>
              {actions?.map((to, i) => (
                <Button
                  key={to}
                  className="max-md:flex-1"
                  variant={i === 0 ? "default" : "outline"}
                  disabled={pending}
                  onClick={() => request(to)}
                >
                  {STATUS_ACTIONS[to]}
                </Button>
              ))}
              {actions?.length === 0 && (
                <p className="text-muted-foreground w-full px-1 text-sm md:w-auto">
                  Pilih order dengan status yang sama
                </p>
              )}
            </SlideUp>
          )}
        </AnimatePresence>
      </div>

      <Dialog open={filtering} onOpenChange={setFiltering}>
        <DialogContent variant="sheet">
          <FilterForm
            filters={filters}
            onApply={(next) => {
              setFiltering(false);
              go(ordersHref({ ...next, q: filters.q }));
            }}
            onSelect={
              selectable.length > 0
                ? () => {
                    setFiltering(false);
                    setSelecting(true);
                  }
                : undefined
            }
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirming !== null && selected.length > 0}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        {confirming && (
          <ConfirmBulk
            to={confirming}
            targets={targets}
            waDown={waDown}
            pending={pending}
            onApply={(chosen) => apply(confirming, chosen)}
            onCancel={() => setConfirming(null)}
          />
        )}
      </Dialog>

      <OrderDrawer order={opened} listHref={ordersHref(filters, page)} />
    </>
  );
}

function FilterForm({
  filters,
  onApply,
  onSelect,
}: {
  filters: OrderFilters;
  onApply: (filters: OrderFilters) => void;
  onSelect?: () => void;
}) {
  const [draft, setDraft] = useState(filters);
  const update = (patch: Partial<OrderFilters>) =>
    setDraft((current) => ({ ...current, ...patch }));
  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(draft);
      }}
    >
      <DialogHeader>
        <DialogTitle>Filter order</DialogTitle>
        <DialogDescription className="sr-only">
          Saring daftar order menurut tahap, pembayaran, dan tanggal masuk.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        {onSelect && (
          <Button
            type="button"
            variant="outline"
            className="w-full lg:hidden"
            onClick={onSelect}
          >
            <ListChecks aria-hidden />
            Pilih beberapa order
          </Button>
        )}
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Tahap</span>
          <NativeSelect
            value={draft.status}
            onChange={(e) => update({ status: e.target.value as OrderView })}
          >
            {Object.entries(ORDER_VIEWS).map(([value, { label }]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold">Pembayaran</span>
          <NativeSelect
            value={draft.pay}
            onChange={(e) =>
              update({ pay: e.target.value as PaymentStatus | "" })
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
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-sm font-semibold">
            Tanggal masuk
          </legend>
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
        </fieldset>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <Checkbox
            checked={draft.late === "1"}
            onCheckedChange={(on) => update({ late: on ? "1" : "" })}
          />
          Hanya yang lewat estimasi
        </label>
      </DialogBody>
      <DialogFooter className="flex-row *:flex-1 sm:*:flex-none">
        <Button
          type="button"
          variant="outline"
          onClick={() => onApply(NO_FILTERS)}
        >
          Hapus filter
        </Button>
        <Button type="submit">Terapkan</Button>
      </DialogFooter>
    </form>
  );
}

function ConfirmBulk({
  to,
  targets,
  waDown,
  pending,
  onApply,
  onCancel,
}: {
  to: OrderStatus;
  targets: (OrderRow & StatusTarget)[];
  waDown: boolean;
  pending: boolean;
  onApply: (chosen: OrderRow[]) => void;
  onCancel: () => void;
}) {
  const { messages, unpaid } = statusEffects(targets, to);
  if (unpaid.length === 0) {
    return (
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tandai {targets.length} order selesai?</DialogTitle>
          <DialogDescription>
            {waDown
              ? `WhatsApp terputus, jadi ${messages} pelanggan belum tentu dikabari bahwa cuciannya siap diambil.`
              : `${messages} pelanggan langsung dikabari lewat WhatsApp bahwa cuciannya siap diambil. Pesan tidak bisa ditarik.`}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Batal
          </Button>
          <Button disabled={pending} onClick={() => onApply(targets)}>
            {pending ? "Memproses…" : STATUS_ACTIONS[to]}
          </Button>
        </DialogFooter>
      </DialogContent>
    );
  }
  const paid = targets.filter((o) => o.remaining <= 0);
  const owed = unpaid.reduce((sum, o) => sum + o.remaining, 0);
  return (
    <DialogContent className="max-h-[90dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{unpaid.length} order belum lunas</DialogTitle>
        <DialogDescription>
          Total tagihannya {formatRupiah(owed)}. Terima pembayarannya sebelum
          cucian diserahkan.
        </DialogDescription>
      </DialogHeader>
      <ul className="divide-y border-y">
        {unpaid.map((o) => (
          <li key={o.id}>
            <Link
              href={`/app/orders/${o.id}`}
              className="hover:bg-secondary flex min-h-11 items-center justify-between gap-3 py-2 tabular-nums"
            >
              <span className="min-w-0 break-words">
                {o.customerName}{" "}
                <span className="text-muted-foreground text-sm">{o.code}</span>
              </span>
              <span className="shrink-0 font-semibold">
                {formatRupiah(o.remaining)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <DialogFooter>
        <Button
          variant="outline"
          disabled={pending}
          onClick={() => onApply(targets)}
        >
          Tetap serahkan semua
        </Button>
        {paid.length > 0 ? (
          <Button autoFocus disabled={pending} onClick={() => onApply(paid)}>
            {pending ? "Memproses…" : `Serahkan ${paid.length} yang lunas`}
          </Button>
        ) : (
          <Button autoFocus onClick={onCancel}>
            Batal
          </Button>
        )}
      </DialogFooter>
    </DialogContent>
  );
}
