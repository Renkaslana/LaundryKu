import { HandCoins } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExportButtons } from "@/components/app/export-buttons";
import { PageHeader, EmptyState } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { PaymentLabel } from "@/components/app/payment-badge";
import { StatusBadge } from "@/components/app/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { formatDate, formatRupiah } from "@/lib/format";
import { currentSubscription, hasFeature } from "@/server/plan";
import { RECEIVABLE_WHERE, receivableSummary } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Piutang" };

const PAGE_SIZE = 20;

export default async function ReceivablesPage({
  searchParams,
}: PageProps<"/app/payments/receivables">) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const canExport =
    user.role === "owner" &&
    hasFeature(await currentSubscription(db), "export");
  const { count, amount } = await receivableSummary(db);
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number((await searchParams).page)) || 1),
  );
  const orders = await db.order.findMany({
    where: RECEIVABLE_WHERE,
    include: { customer: { select: { name: true } } },
    orderBy: { id: "asc" }, // yang paling lama menunggak di atas
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  if (count === 0) {
    return (
      <>
        <PageHeader title="Piutang" />
        <EmptyState title="Tidak ada piutang">
          Semua order sudah lunas.
        </EmptyState>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Piutang"
        action={canExport && <ExportButtons query={{ type: "receivables" }} />}
      />
      <StatCard
        label={`Belum dibayar dari ${count} order`}
        value={formatRupiah(amount)}
        icon={HandCoins}
        tone="amber"
        size="large"
        className="mb-6"
      />
      <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
        {orders.map((order) => (
          <li key={String(order.id)}>
            <Link
              href={`/app/orders/${order.id}`}
              className="hover:bg-secondary focus-visible:ring-ring/50 block space-y-1 p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-medium break-words">
                  {order.customer.name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatRupiah(order.total.minus(order.paidAmount).toFixed(0))}
                </span>
              </span>
              <span className="text-muted-foreground flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm tabular-nums">
                <span>
                  {order.code} · {formatDate(order.createdAt)}
                </span>
                <span className="flex items-center gap-2">
                  <PaymentLabel status={order.paymentStatus} />
                  <StatusBadge status={order.status} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(n) => `/app/payments/receivables?page=${n}`}
      />
    </>
  );
}
