import { EDITABLE_STATUSES } from "@/lib/order-status";
import { formatWhen, lowerFirst } from "@/lib/order-timing";
import type { tenantDb } from "./db";
import { lateWhere } from "./order-list";
import { ORDER_LIST_INCLUDE, RECEIVABLE_WHERE, toOrderRow } from "./queries";

type Db = ReturnType<typeof tenantDb>;

const NAMES = 3;

/** "Rina, Budi, dan 2 order lain". `names` sudah dibatasi NAMES. */
function nameList(names: string[], count: number) {
  const unique = [...new Set(names)].join(", ");
  const more = count - names.length;
  return more > 0 ? `${unique}, dan ${more} order lain` : unique;
}

/** Yang perlu ditangani di Beranda. `text` kosong jika jumlahnya nol. */
export async function attention(db: Db, now: Date) {
  const late = { deletedAt: null, ...lateWhere(now) };
  const waiting = { deletedAt: null, status: "done" as const };
  const customer = { select: { name: true } };
  const [lateCount, lateOrders, waitingCount, waitingOrders, largest] =
    await Promise.all([
      db.order.count({ where: late }),
      db.order.findMany({
        where: late,
        include: ORDER_LIST_INCLUDE,
        orderBy: [{ estimatedDoneAt: "asc" }, { id: "asc" }],
        take: NAMES,
      }),
      db.order.count({ where: waiting }),
      db.order.findMany({
        where: waiting,
        select: { customer },
        orderBy: [{ doneAt: "asc" }, { id: "asc" }],
        take: NAMES,
      }),
      largestReceivable(db),
    ]);
  const [first] = lateOrders;
  return {
    late: {
      count: lateCount,
      text:
        lateCount === 1 && first
          ? `${first.customer.name}, ${toOrderRow(first, now).summary}, sejak ${lowerFirst(formatWhen(first.estimatedDoneAt, now))}`
          : nameList(
              lateOrders.map((o) => o.customer.name),
              lateCount,
            ),
    },
    waiting: {
      count: waitingCount,
      text: nameList(
        waitingOrders.map((o) => o.customer.name),
        waitingCount,
      ),
    },
    largest,
  };
}

/** Sisa tagihan terbesar. DP hanya bisa mengalahkan yang belum bayar jika totalnya lebih besar. */
async function largestReceivable(db: Db) {
  const select = {
    total: true,
    paidAmount: true,
    customer: { select: { name: true } },
  };
  const unpaid = await db.order.findFirst({
    where: { ...RECEIVABLE_WHERE, paymentStatus: "unpaid" },
    orderBy: [{ total: "desc" }, { id: "asc" }],
    select,
  });
  const partial = await db.order.findMany({
    where: {
      ...RECEIVABLE_WHERE,
      paymentStatus: "partial",
      total: { gt: unpaid?.total ?? 0 },
    },
    select,
  });
  return [...(unpaid ? [unpaid] : []), ...partial]
    .map((o) => ({
      name: o.customer.name,
      amount: Number(o.total) - Number(o.paidAmount),
    }))
    .reduce<{ name: string; amount: number } | null>(
      (top, o) => (top && top.amount >= o.amount ? top : o),
      null,
    );
}

export const QUEUE_SIZE = 8;

/** Yang harus dikerjakan berikutnya: estimasi terdekat dulu, jadi yang terlambat di atas. */
export async function workQueue(db: Db, now: Date) {
  const orders = await db.order.findMany({
    where: { deletedAt: null, status: { in: EDITABLE_STATUSES } },
    include: ORDER_LIST_INCLUDE,
    orderBy: [{ estimatedDoneAt: "asc" }, { id: "asc" }],
    take: QUEUE_SIZE,
  });
  return orders.map((order) => toOrderRow(order, now));
}
