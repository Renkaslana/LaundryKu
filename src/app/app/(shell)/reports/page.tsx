import type { Metadata } from "next";
import Link from "next/link";
import { ExportButtons } from "@/components/app/export-buttons";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { reportHref } from "@/components/app/report-href";
import { ReportFilters } from "@/components/app/report-filters";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";
import { presetPeriods, wibDay, wibMidnight } from "@/lib/period";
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
  const from = formatDate(wibMidnight(filter.from)!);
  const to = formatDate(wibMidnight(filter.to)!);

  return (
    <>
      <PageHeader
        title="Laporan"
        action={canExport && <ExportButtons query={filter} />}
      />
      <ReportFilters
        values={filter}
        presets={presetPeriods(wibDay(new Date()))}
        cashiers={receivers}
      />
      <div className="space-y-6">
        <section
          aria-labelledby="recap"
          className="bg-card rounded-xl border p-4 tabular-nums sm:p-6"
        >
          <h2 id="recap" className="text-muted-foreground text-sm">
            Uang diterima, {from === to ? from : `${from} sampai ${to}`}
          </h2>
          <p className="text-3xl font-bold">{formatRupiah(total.amount)}</p>
          <p className="text-muted-foreground text-sm">
            {total.count} pembayaran
          </p>
          <dl className="mt-4 divide-y border-t">
            {Object.entries(METHOD_LABELS)
              .filter(([m]) => !filter.method || filter.method === m)
              .map(([method, label]) => {
                const { count, amount } =
                  methods[method as keyof typeof METHOD_LABELS];
                return (
                  <div
                    key={method}
                    className="flex items-baseline justify-between gap-4 py-3"
                  >
                    <dt>
                      {label}{" "}
                      <span className="text-muted-foreground text-sm">
                        {count} kali
                      </span>
                    </dt>
                    <dd className="font-semibold">{formatRupiah(amount)}</dd>
                  </div>
                );
              })}
          </dl>
        </section>

        {full && cashiers.length > 0 && (
          <section aria-labelledby="per-cashier">
            <h2 id="per-cashier" className="mb-3 font-semibold">
              Per penerima
            </h2>
            <ul className="bg-card divide-y rounded-xl border tabular-nums">
              {cashiers.map((c) => (
                <li
                  key={c.id}
                  className="flex items-baseline justify-between gap-4 p-4"
                >
                  <span className="min-w-0">
                    <span className="block font-medium break-words">
                      {c.label}
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {c.count} pembayaran, tunai {formatRupiah(c.cash)}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold">
                    {formatRupiah(c.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="transactions">
          <h2 id="transactions" className="mb-3 font-semibold">
            Transaksi
          </h2>
          {payments.length === 0 ? (
            <EmptyState title="Belum ada pembayaran">
              Tidak ada pembayaran yang cocok dengan periode atau filter ini.
            </EmptyState>
          ) : (
            <ul className="bg-card divide-y overflow-hidden rounded-xl border">
              {payments.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/app/orders/${p.orderId}`}
                    className="hover:bg-secondary focus-visible:ring-ring/50 block space-y-1 p-4 tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 font-medium break-words">
                        {p.customer}
                      </span>
                      <span className="shrink-0 font-semibold">
                        {formatRupiah(p.amount)}
                      </span>
                    </span>
                    <span className="text-muted-foreground flex flex-wrap justify-between gap-x-3 text-sm">
                      <span>
                        {p.code} · {formatDateTime(p.paidAt)}
                      </span>
                      <span>
                        {METHOD_LABELS[p.method]}, {p.cashier}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            page={page}
            pageCount={pageCount}
            hrefFor={(n) => reportHref(filter, n)}
          />
        </section>

        <Link
          href="/app/payments/receivables"
          className="bg-card hover:bg-secondary flex items-baseline justify-between gap-4 rounded-xl border p-4 tabular-nums"
        >
          <span>
            <span className="block font-semibold">Laporan piutang</span>
            <span className="text-muted-foreground text-sm">
              {receivable.count} order belum lunas saat ini
            </span>
          </span>
          <span className="shrink-0 font-semibold">
            {formatRupiah(receivable.amount)}
          </span>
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
