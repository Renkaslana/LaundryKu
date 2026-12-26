import type { tenantDb } from "./db";
import { customerSearch, RECEIVABLE_WHERE } from "./queries";

type Db = ReturnType<typeof tenantDb>;

const PAGE_SIZE = 20;

/** Daftar pelanggan menurut nama, dengan order terakhir dan sisa tagihannya. */
export async function listCustomers(
  db: Db,
  query: string,
  requestedPage: number,
) {
  const where = customerSearch(query);
  const total = await db.customer.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.trunc(requestedPage) || 1));
  const customers = await db.customer.findMany({
    where,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });
  const customerId = { in: customers.map((c) => c.id) };
  const [visits, debts] = await Promise.all([
    db.order.groupBy({
      by: ["customerId"],
      where: { customerId, deletedAt: null, status: { not: "cancelled" } },
      _max: { createdAt: true },
    }),
    db.order.groupBy({
      by: ["customerId"],
      where: { ...RECEIVABLE_WHERE, customerId },
      _sum: { total: true, paidAmount: true },
    }),
  ]);
  const lastOrder = new Map(
    visits.map((v) => [v.customerId, v._max.createdAt]),
  );
  const owing = new Map(
    debts.map((d) => [
      d.customerId,
      Number(d._sum.total ?? 0) - Number(d._sum.paidAmount ?? 0),
    ]),
  );
  return {
    rows: customers.map((c) => ({
      id: String(c.id),
      name: c.name,
      phone: c.phone,
      waOptOut: c.waOptOut,
      lastOrderAt: lastOrder.get(c.id) ?? null,
      owing: owing.get(c.id) ?? 0,
    })),
    total,
    page,
    pageCount,
  };
}
