import { ChevronDown, ChevronRight, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExportMenu } from "@/components/app/export-menu";
import { Panel } from "@/components/app/home-panel";
import { PageHeader } from "@/components/app/page-header";
import { ReportFilterButton } from "@/components/app/report-filters";
import { reportHref } from "@/components/app/report-href";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { TabNav } from "@/components/ui/tab-nav";
import { PaymentMethod } from "@/generated/prisma/enums";
import {
  formatDate,
  formatDateTime,
  formatDay,
  formatRupiah,
} from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";
import { presetPeriods, wibDay, wibMidnight } from "@/lib/period";
import { cn } from "@/lib/utils";
import { currentSubscription, hasFeature } from "@/server/plan";
import { receivableSummary } from "@/server/queries";
import {
  listPayments,
  listReceivers,
  parseReportFilter,
  paymentRecap,
} from "@/server/reports";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Laporan" };

const PAGE_SIZE = 20;

type Row = Awaited<ReturnType<typeof listPayments>>[number];

const COLUMNS: Column<Row>[] = [
  {
    key: "waktu",
    header: "Waktu",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (row) => formatDateTime(row.paidAt),
  },
  {
    key: "pelanggan",
    header: "Pelanggan",
    card: "title",
    cell: (row) => (
      <>
        <span className="block break-words">{row.customer}</span>
        <span className="text-muted-foreground block text-sm font-normal whitespace-nowrap">
          {row.code}
        </span>
      </>
    ),
  },
  {
    key: "metode",
    header: "Metode",
    card: "side",
    cell: (row) => METHOD_LABELS[row.method],
  },
  {
    key: "pencatat",
    header: "Dicatat oleh",
    card: "detail",
    cell: (row) => (
      <>
        <span className="lg:hidden">Dicatat </span>
        {row.cashier}
      </>
    ),
  },
  {
    key: "jumlah",
    header: "Jumlah",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: (row) => (
      <span className="font-semibold">{formatRupiah(row.amount)}</span>
    ),
  },
];

const FOCUS =
  "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px] focus-visible:ring-inset";

export default async function ReportsPage({
  searchParams,
}: PageProps<"/app/reports">) {
  const { db } = await requireTenantPage("owner");
  const params = await searchParams;
  const subscription = await currentSubscription(db);
  const full = hasFeature(subscription, "fullReports");
  const canExport = hasFeature(subscription, "export");
  const filter = parseReportFilter((key) => {
    const value = params[key];
    return typeof value === "string" ? value : null;
  });
  if (!full) filter.cashier = "";

  const [recap, receivers, receivable] = await Promise.all([
    paymentRecap(db, filter),
    full ? listReceivers(db) : [],
    receivableSummary(db),
  ]);
  const { total, methods, cashiers } = recap;
  const pageCount = Math.max(1, Math.ceil(total.count / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number(params.page)) || 1),
  );
  const payments = await listPayments(db, filter, {
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  const to = formatDate(wibMidnight(filter.to)!);
  const from =
    filter.from.slice(0, 4) === filter.to.slice(0, 4)
      ? formatDay(filter.from)
      : formatDate(wibMidnight(filter.from)!);
  const presets = presetPeriods(wibDay(new Date()));
  // Di hari Senin "Hari ini" dan "Minggu ini" rentangnya sama; cukup satu yang aktif.
  const current = presets.findIndex(
    (p) => p.from === filter.from && p.to === filter.to,
  );
  const active = [
    filter.method && METHOD_LABELS[filter.method],
    filter.cashier &&
      `dicatat ${receivers.find((r) => r.id === filter.cashier)?.name ?? "orang tidak dikenal"}`,
  ].filter(Boolean);

  const receiverList = (
    <ul className="divide-y tabular-nums">
      {cashiers.map((c) => (
        <li key={c.id}>
          <Link
            href={reportHref({
              ...filter,
              cashier: filter.cashier === c.id ? "" : c.id,
            })}
            scroll={false}
            aria-current={filter.cashier === c.id ? "true" : undefined}
            className={cn(
              "hover:bg-secondary/70 aria-[current=true]:bg-selected flex items-baseline justify-between gap-4 px-4 py-3 lg:px-5",
              FOCUS,
            )}
          >
            <span className="min-w-0">
              <span className="block font-semibold break-words">{c.label}</span>
              <span className="text-muted-foreground block text-sm">
                {c.count} pembayaran, tunai {formatRupiah(c.cash)}
              </span>
            </span>
            <span className="shrink-0 font-semibold">
              {formatRupiah(c.amount)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
  const showReceivers = full && cashiers.length > 0;

  return (
    <>
      <PageHeader
        title="Laporan"
        action={
          <div className="flex gap-2">
            <ReportFilterButton values={filter} cashiers={receivers} />
            {canExport && <ExportMenu query={filter} />}
          </div>
        }
      />
      <div className="space-y-3 md:space-y-4">
        <TabNav
          replace
          label="Periode"
          className="max-md:-mx-4 max-md:px-4"
          items={presets.map((preset, index) => ({
            href: reportHref({
              ...filter,
              from: preset.from,
              to: preset.to,
            }),
            label: preset.label,
            active: index === current,
          }))}
        />
        {active.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 text-sm">
            <p role="status">
              Filter: <span className="font-semibold">{active.join(", ")}</span>
            </p>
            <Link
              href={reportHref({ ...filter, method: "", cashier: "" })}
              replace
              scroll={false}
              className="text-primary-strong flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
            >
              Hapus filter
            </Link>
          </div>
        )}

        <section
          aria-label="Uang diterima"
          className="bg-card shadow-card overflow-hidden rounded-xl border tabular-nums"
        >
          <div className="p-4 lg:px-5">
            <p className="text-muted-foreground text-sm">
              Uang diterima,{" "}
              {filter.from === filter.to ? to : `${from} sampai ${to}`}
            </p>
            <p className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight">
              {formatRupiah(total.amount)}
            </p>
            <p className="text-muted-foreground text-sm">
              {total.count} pembayaran
            </p>
          </div>
          <ul
            aria-label="Per metode"
            className="divide-y border-t sm:flex sm:divide-x sm:divide-y-0"
          >
            {Object.values(PaymentMethod)
              .filter((method) => !filter.method || filter.method === method)
              .map((method) => (
                <li key={method} className="flex-1">
                  <Link
                    href={reportHref({
                      ...filter,
                      method: filter.method === method ? "" : method,
                    })}
                    scroll={false}
                    aria-current={filter.method === method ? "true" : undefined}
                    className={cn(
                      "hover:bg-secondary/70 block px-4 py-3 lg:px-5",
                      FOCUS,
                    )}
                  >
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 sm:max-xl:flex-col">
                      <span>
                        <span className="font-semibold">
                          {METHOD_LABELS[method]}
                        </span>{" "}
                        <span className="text-muted-foreground text-sm">
                          {methods[method].count} kali
                        </span>
                      </span>
                      <span className="font-semibold">
                        {formatRupiah(methods[method].amount)}
                      </span>
                    </span>
                    {filter.method === method ? (
                      <span className="text-primary-strong mt-1 flex items-center gap-1 text-sm font-semibold">
                        <X className="size-4" aria-hidden />
                        Tampilkan semua metode
                      </span>
                    ) : (
                      <span
                        className="bg-secondary mt-2 block h-1.5 overflow-hidden rounded-full"
                        aria-hidden
                      >
                        <span
                          className="bg-primary block h-full rounded-full"
                          style={{
                            width: `${(methods[method].amount / (total.amount || 1)) * 100}%`,
                          }}
                        />
                      </span>
                    )}
                  </Link>
                </li>
              ))}
          </ul>
        </section>

        <div
          className={cn(
            "grid items-start gap-3 md:gap-4",
            showReceivers && "xl:grid-cols-[20rem_minmax(0,1fr)]",
          )}
        >
          {showReceivers && (
            <>
              <details className="group bg-card shadow-card overflow-hidden rounded-xl border lg:hidden">
                <summary
                  className={cn(
                    "flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 font-bold [&::-webkit-details-marker]:hidden",
                    FOCUS,
                  )}
                >
                  Per penerima
                  <ChevronDown
                    className="size-5 shrink-0 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden
                  />
                </summary>
                <div className="border-t">{receiverList}</div>
              </details>
              <div className="max-lg:hidden">
                <Panel title="Per penerima">{receiverList}</Panel>
              </div>
            </>
          )}
          <section aria-label="Transaksi" className="min-w-0">
            <DataList
              label="Transaksi"
              columns={COLUMNS}
              rows={payments}
              rowKey={(row) => row.id}
              hrefFor={(row) => `/app/orders/${row.orderId}`}
              empty={
                <EmptyState framed={false} title="Belum ada pembayaran">
                  Tidak ada pembayaran yang cocok dengan periode atau filter
                  ini.
                </EmptyState>
              }
            />
            <Pagination
              page={page}
              pageCount={pageCount}
              hrefFor={(n) => reportHref(filter, n)}
            />
          </section>
        </div>

        <Link
          href="/app/payments/receivables"
          className={cn(
            "bg-card hover:bg-secondary/70 shadow-card flex items-center justify-between gap-4 rounded-xl border p-4 tabular-nums lg:px-5",
            FOCUS,
          )}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Piutang</span>
            <span className="text-muted-foreground text-sm">
              {receivable.count} order belum lunas saat ini
            </span>
          </span>
          <span className="shrink-0 font-semibold">
            {formatRupiah(receivable.amount)}
          </span>
          <ChevronRight
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden
          />
        </Link>
        {!canExport && (
          <p className="text-muted-foreground text-sm">
            Rincian per kasir serta ekspor PDF dan Excel tersedia di paket Pro.
          </p>
        )}
      </div>
    </>
  );
}
