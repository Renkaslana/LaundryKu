import { MessageCircle, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditCustomerButton } from "@/components/app/customer-form";
import { ORDER_COLUMNS } from "@/components/app/order-columns";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatStrip } from "@/components/ui/stat-strip";
import { formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import {
  ORDER_LIST_INCLUDE,
  RECEIVABLE_WHERE,
  toOrderRow,
} from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Detail pelanggan" };

const RECENT = 20;

/** Nama pelanggan sudah menjadi judul halaman, jadi barisnya diwakili kode nota. */
const COLUMNS = ORDER_COLUMNS.map((column) =>
  column.key === "pelanggan"
    ? {
        ...column,
        header: "Nota",
        cell: ({ code }: { code: string }) => (
          <span className="whitespace-nowrap">{code}</span>
        ),
      }
    : column,
);

export default async function CustomerPage({
  params,
}: PageProps<"/app/customers/[id]">) {
  const { db } = await requireTenantPage("owner", "cashier");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const customerId = id.data;
  const [customer, orders, stats, debt, subscription, services] =
    await Promise.all([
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
      db.order.aggregate({
        where: { ...RECEIVABLE_WHERE, customerId },
        _sum: { total: true, paidAmount: true },
      }),
      currentSubscription(db),
      db.service.count({ where: { isActive: true } }),
    ]);
  if (!customer) notFound();
  const now = new Date();
  const canWrite = !isReadOnlyStatus(subscription?.status);
  const owing =
    Number(debt._sum.total ?? 0) - Number(debt._sum.paidAmount ?? 0);

  return (
    <>
      <PageHeader
        title={customer.name}
        back={{ href: "/app/customers", label: "Pelanggan" }}
        description={
          <span className="tabular-nums">
            <a
              href={`tel:+${customer.phone}`}
              className="focus-visible:ring-ring/50 -my-3 inline-block rounded-sm py-3 whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
            >
              {formatPhone(customer.phone)}
            </a>
            {customer.waOptOut && ", tidak dikirimi WA otomatis"}
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
            <Button asChild variant="outline">
              <a
                href={`https://wa.me/${customer.phone}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle aria-hidden />
                WhatsApp
              </a>
            </Button>
            {canWrite && (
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
            )}
            {canWrite && services > 0 && (
              <Button asChild>
                <Link href={`/app/orders/create?customer=${customer.id}`}>
                  <Plus aria-hidden />
                  Order baru
                </Link>
              </Button>
            )}
          </div>
        }
      />
      <div className="space-y-3 md:space-y-4">
        <StatStrip
          label="Ringkasan pelanggan"
          items={[
            {
              label: "Total belanja",
              value: formatRupiah(stats._sum.total?.toFixed(0) ?? "0"),
            },
            { label: "Jumlah order", value: stats._count },
            ...(owing > 0
              ? [
                  {
                    label: "Belum lunas",
                    value: (
                      <span className="text-payment-partial">
                        {formatRupiah(owing)}
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />
        {(customer.address || customer.notes) && (
          <dl className="bg-card shadow-card space-y-3 rounded-xl border p-4 break-words whitespace-pre-line">
            {customer.address && (
              <div>
                <dt className="text-muted-foreground text-sm">Alamat</dt>
                <dd>{customer.address}</dd>
              </div>
            )}
            {customer.notes && (
              <div>
                <dt className="text-muted-foreground text-sm">Catatan</dt>
                <dd>{customer.notes}</dd>
              </div>
            )}
          </dl>
        )}
        <section aria-labelledby="riwayat" className="space-y-3 pt-3">
          <h2 id="riwayat" className="font-bold">
            {orders.length === RECENT
              ? `${RECENT} order terakhir`
              : "Riwayat order"}
          </h2>
          <DataList
            label="Riwayat order"
            columns={COLUMNS}
            rows={orders.map((order) => toOrderRow(order, now))}
            rowKey={(order) => order.id}
            hrefFor={(order) => `/app/orders/${order.id}`}
            empty={
              <EmptyState framed={false} title="Belum pernah order">
                Order pelanggan ini akan muncul di sini.
              </EmptyState>
            }
          />
        </section>
      </div>
    </>
  );
}
