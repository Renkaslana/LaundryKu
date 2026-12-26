import type { OrderRow } from "@/components/app/order-columns";
import type { OrderStatus } from "@/generated/prisma/enums";
import { ORDER_VIEWS, type OrderFilters } from "@/lib/order-list";
import { EDITABLE_STATUSES } from "@/lib/order-status";
import { periodRange } from "@/lib/period";
import type { tenantDb } from "./db";
import { customerSearch, ORDER_LIST_INCLUDE, toOrderRow } from "./queries";

const PAGE_SIZE = 20;

type Db = ReturnType<typeof tenantDb>;
type Segment = {
  statuses: OrderStatus[];
  orderBy: object[];
};

/** Belum selesai padahal estimasinya sudah lewat. */
export const lateWhere = (now: Date) => ({
  status: { in: EDITABLE_STATUSES },
  estimatedDoneAt: { lt: now },
});

/** Yang dikerjakan: estimasi terdekat dulu, jadi yang terlambat di atas. Lalu yang paling lama menunggu diambil. */
function segmentsFor(statuses: readonly OrderStatus[]): Segment[] {
  if (statuses.includes("picked_up") || statuses.includes("cancelled")) {
    return [{ statuses: [...statuses], orderBy: [{ id: "desc" }] }];
  }
  return [
    {
      statuses: statuses.filter((s) => EDITABLE_STATUSES.includes(s)),
      orderBy: [{ estimatedDoneAt: "asc" }, { id: "asc" }],
    },
    {
      statuses: statuses.filter((s) => s === "done"),
      orderBy: [{ doneAt: "asc" }, { id: "asc" }],
    },
  ];
}

export async function listOrders(
  db: Db,
  filters: OrderFilters,
  requestedPage: number,
  now: Date,
) {
  const base = {
    deletedAt: null,
    createdAt: {
      gte: filters.from
        ? periodRange({ from: filters.from, to: filters.from }).gte
        : undefined,
      lt: filters.to
        ? periodRange({ from: filters.to, to: filters.to }).lt
        : undefined,
    },
    AND: [
      // Order batal tidak punya tagihan, jadi tidak ikut saat menyaring pembayaran.
      filters.pay
        ? {
            paymentStatus: filters.pay,
            status: { not: "cancelled" as const },
          }
        : {},
      filters.late ? lateWhere(now) : {},
      filters.q
        ? {
            OR: [
              { code: { contains: filters.q, mode: "insensitive" as const } },
              { customer: customerSearch(filters.q) },
            ],
          }
        : {},
    ],
  };
  const groups = await db.order.groupBy({
    by: ["status"],
    where: base,
    _count: true,
  });
  const counts: Partial<Record<OrderStatus, number>> = Object.fromEntries(
    groups.map((g) => [g.status, g._count]),
  );
  const count = (statuses: readonly OrderStatus[]) =>
    statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0);

  const { statuses } = ORDER_VIEWS[filters.status];
  const total = count(statuses);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.trunc(requestedPage) || 1));

  const rows: OrderRow[] = [];
  let skip = (page - 1) * PAGE_SIZE;
  for (const segment of segmentsFor(statuses)) {
    const size = count(segment.statuses);
    const take = PAGE_SIZE - rows.length;
    if (skip < size && take > 0) {
      const orders = await db.order.findMany({
        where: { ...base, status: { in: segment.statuses } },
        include: ORDER_LIST_INCLUDE,
        orderBy: segment.orderBy,
        skip,
        take,
      });
      rows.push(...orders.map((order) => toOrderRow(order, now)));
    }
    skip = Math.max(0, skip - size);
  }
  return { rows, counts, total, page, pageCount };
}
