import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  type OrderFilters,
  OrdersManager,
} from "@/components/app/orders-manager";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { wibMidnight } from "@/lib/period";
import { ORDER_LIST_INCLUDE, toOrderRow } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Order" };

const PAGE_SIZE = 20;

export default async function OrdersPage({
  searchParams,
}: PageProps<"/app/orders">) {
  const { db } = await requireTenantPage("owner", "cashier");
  const params = await searchParams;
  const param = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  };
  const filters: OrderFilters = {
    q: param("q"),
    status: Object.values(OrderStatus).find((s) => s === param("status")) ?? "",
    pay: Object.values(PaymentStatus).find((s) => s === param("pay")) ?? "",
    from: wibMidnight(param("from")) ? param("from") : "",
    to: wibMidnight(param("to")) ? param("to") : "",
  };

  const to = wibMidnight(filters.to);
  const base = {
    deletedAt: null,
    // Order batal tidak punya tagihan, jadi tidak ikut saat menyaring pembayaran.
    ...(filters.pay && {
      paymentStatus: filters.pay,
      NOT: { status: OrderStatus.cancelled },
    }),
    createdAt: {
      gte: wibMidnight(filters.from),
      lt: to && new Date(to.getTime() + 86_400_000), // tanggal "sampai" ikut dihitung
    },
    ...(filters.q && {
      OR: [
        { code: { contains: filters.q, mode: "insensitive" as const } },
        {
          customer: {
            name: { contains: filters.q, mode: "insensitive" as const },
          },
        },
      ],
    }),
  };
  const groups = await db.order.groupBy({
    by: ["status"],
    where: base,
    _count: true,
  });
  const counts = Object.fromEntries(groups.map((g) => [g.status, g._count]));
  const total = groups
    .filter((g) => !filters.status || g.status === filters.status)
    .reduce((sum, g) => sum + g._count, 0);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number(params.page)) || 1),
  );
  const orders = await db.order.findMany({
    where: { ...base, status: filters.status || undefined },
    include: ORDER_LIST_INCLUDE,
    orderBy: { id: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  const createButton = (
    <Button asChild>
      <Link href="/app/orders/create">
        <Plus aria-hidden />
        Order baru
      </Link>
    </Button>
  );
  const filtered = Object.values(filters).some(Boolean);
  if (total === 0 && !filtered) {
    return (
      <>
        <PageHeader title="Order" />
        <EmptyState title="Belum ada order" action={createButton}>
          Catat cucian pertama. Total dan estimasi selesai dihitung otomatis.
        </EmptyState>
      </>
    );
  }
  const now = new Date();
  return (
    <>
      <PageHeader
        title="Order"
        action={
          <div className="flex gap-2">
            <Button asChild variant="outline">
              <Link href="/app/payments/receivables">Piutang</Link>
            </Button>
            {createButton}
          </div>
        }
      />
      <OrdersManager
        orders={orders.map((order) => toOrderRow(order, now))}
        {...{ filters, counts, page, pageCount, total }}
      />
    </>
  );
}
