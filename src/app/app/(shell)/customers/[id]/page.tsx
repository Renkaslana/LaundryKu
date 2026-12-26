import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditCustomerButton } from "@/components/app/customer-form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { ORDER_LIST_INCLUDE, toOrderRow } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Detail pelanggan" };

const RECENT = 20;

export default async function CustomerPage({
  params,
}: PageProps<"/app/customers/[id]">) {
  const { db } = await requireTenantPage("owner", "cashier");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const customerId = id.data;
  const [customer, orders, stats] = await Promise.all([
    db.customer.findUnique({ where: { id: customerId } }),
    db.order.findMany({
      where: { customerId, deletedAt: null },
      include: ORDER_LIST_INCLUDE,
      orderBy: { id: "desc" },
      take: RECENT,
    }),
    db.order.aggregate({
      where: { customerId, deletedAt: null, status: { not: "cancelled" } },
      _sum: { total: true },
      _count: true,
    }),
  ]);
  if (!customer) notFound();
  const now = new Date();

  return (
    <>
      <PageHeader
        title={customer.name}
        description={
          <span className="tabular-nums">
            {formatPhone(customer.phone)}
            {customer.waOptOut && ", tidak dikirimi WA"}
          </span>
        }
        action={
          <div className="flex gap-2">
            <EditCustomerButton
              customer={{
                id: String(customer.id),
                name: customer.name,
                phone: customer.phone,
                address: customer.address ?? "",
                notes: customer.notes ?? "",
                waOptOut: customer.waOptOut,
              }}
            />
            <Button asChild>
              <Link href={`/app/orders/create?customer=${customer.id}`}>
                <Plus aria-hidden />
                Order baru
              </Link>
            </Button>
          </div>
        }
      />
      {(customer.address || customer.notes) && (
        <div className="bg-card mb-6 space-y-1 rounded-xl border p-4 break-words whitespace-pre-line">
          {customer.address && <p>{customer.address}</p>}
          {customer.notes && (
            <p className="text-muted-foreground">{customer.notes}</p>
          )}
        </div>
      )}
      <dl className="mb-6 grid grid-cols-2 gap-4">
        <Stat label="Total belanja">
          {formatRupiah(stats._sum.total?.toFixed(0) ?? "0")}
        </Stat>
        <Stat label="Jumlah order">{stats._count}</Stat>
      </dl>
      <h2 className="mb-3 font-semibold">
        {orders.length === RECENT
          ? `${RECENT} order terakhir`
          : "Riwayat order"}
      </h2>
      {orders.length === 0 ? (
        <EmptyState title="Belum pernah order">
          Order pelanggan ini akan muncul di sini.
        </EmptyState>
      ) : (
        <ul className="bg-card divide-y overflow-hidden rounded-xl border">
          {orders.map((order) => {
            const row = toOrderRow(order, now);
            return (
              <li key={row.id}>
                <Link
                  href={`/app/orders/${row.id}`}
                  className="hover:bg-secondary focus-visible:ring-ring/50 block space-y-1 p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-medium tabular-nums">{row.code}</span>
                    <StatusBadge status={row.status} />
                  </span>
                  <span className="text-muted-foreground flex justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{row.summary}</span>
                    <span className="text-foreground shrink-0 font-semibold tabular-nums">
                      {formatRupiah(row.total)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card rounded-xl border p-4">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{children}</dd>
    </div>
  );
}
