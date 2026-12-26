import { PaymentMethod } from "@/generated/prisma/enums";
import { EDITABLE_STATUSES } from "@/lib/order-status";
import { formatPhone } from "@/lib/phone";
import {
  addDays,
  daysBetween,
  monthStart,
  type Period,
  periodRange,
  wibDay,
  wibMidnight,
  weekStart,
} from "@/lib/period";
import { idSchema } from "@/lib/schemas";
import type { tenantDb } from "./db";
import { RECEIVABLE_WHERE } from "./queries";

type Db = ReturnType<typeof tenantDb>;

/**
 * Omzet = uang yang diterima (tabel payments menurut paidAt), bukan nilai order (F9). Kolom uang
 * selalu rupiah bulat, jadi aman dijumlahkan sebagai number.
 */
export type ReportFilter = Period & {
  method: PaymentMethod | "";
  /** Id kasir, "" = semua. */
  cashier: string;
};

export const MAX_DAYS = 366;

/** Baca filter dari URL. Isian yang salah kembali ke bawaan: bulan ini, semua kasir dan metode. */
export function parseReportFilter(
  get: (key: string) => string | null | undefined,
  now = new Date(),
): ReportFilter {
  const today = wibDay(now);
  const day = (key: string) => {
    const value = get(key) ?? "";
    return wibMidnight(value) ? value : undefined;
  };
  let from = day("from") ?? monthStart(day("to") ?? today);
  let to = day("to") ?? (from > today ? from : today);
  if (from > to) [from, to] = [to, from];
  if (daysBetween(from, to) >= MAX_DAYS) from = addDays(to, 1 - MAX_DAYS);
  const method = get("method");
  const cashier = get("cashier") ?? "";
  return {
    from,
    to,
    method: Object.values(PaymentMethod).find((m) => m === method) ?? "",
    cashier: idSchema.safeParse(cashier).success ? cashier : "",
  };
}

const paymentWhere = (filter: ReportFilter) => ({
  paidAt: periodRange(filter),
  order: { deletedAt: null },
  method: filter.method || undefined,
  receivedById: filter.cashier ? BigInt(filter.cashier) : undefined,
});

/** Total periode, dipecah per metode dan per penerima. */
export async function paymentRecap(db: Db, filter: ReportFilter) {
  const [groups, users] = await Promise.all([
    db.payment.groupBy({
      by: ["method", "receivedById"],
      where: paymentWhere(filter),
      _sum: { amount: true },
      _count: true,
    }),
    listReceivers(db),
  ]);
  const total = { count: 0, amount: 0 };
  const methods = Object.fromEntries(
    Object.values(PaymentMethod).map((m) => [m, { count: 0, amount: 0 }]),
  ) as Record<PaymentMethod, { count: number; amount: number }>;
  const cashiers = new Map<
    string,
    { id: string; label: string; count: number; amount: number; cash: number }
  >();
  for (const { method, receivedById, _sum, _count } of groups) {
    const amount = Number(_sum.amount);
    const id = String(receivedById);
    let cashier = cashiers.get(id);
    if (!cashier) {
      const label = users.find((u) => u.id === id)?.name ?? "Tidak dikenal";
      cashiers.set(id, (cashier = { id, label, count: 0, amount: 0, cash: 0 }));
    }
    for (const bucket of [total, methods[method], cashier]) {
      bucket.count += _count;
      bucket.amount += amount;
    }
    if (method === "cash") cashier.cash += amount;
  }
  return {
    total,
    methods,
    cashiers: [...cashiers.values()].sort((a, b) => b.amount - a.amount),
  };
}

export async function listPayments(
  db: Db,
  filter: ReportFilter,
  page: { skip?: number; take?: number; order?: "asc" | "desc" } = {},
) {
  const payments = await db.payment.findMany({
    where: paymentWhere(filter),
    orderBy: [{ paidAt: page.order ?? "desc" }, { id: page.order ?? "desc" }],
    skip: page.skip,
    take: page.take,
    select: {
      id: true,
      paidAt: true,
      amount: true,
      method: true,
      receivedBy: { select: { name: true } },
      order: {
        select: { id: true, code: true, customer: { select: { name: true } } },
      },
    },
  });
  return payments.map((p) => ({
    id: String(p.id),
    paidAt: p.paidAt,
    amount: Number(p.amount),
    method: p.method,
    cashier: p.receivedBy.name,
    orderId: String(p.order.id),
    code: p.order.code,
    customer: p.order.customer.name,
  }));
}

/** Piutang saat ini, yang paling lama di atas. Tanpa `page`: semuanya. */
export async function listReceivables(
  db: Db,
  page: { skip?: number; take?: number } = {},
) {
  const orders = await db.order.findMany({
    where: RECEIVABLE_WHERE,
    orderBy: { id: "asc" },
    ...page,
    include: { customer: { select: { name: true, phone: true } } },
  });
  return orders.map((o) => ({
    id: String(o.id),
    code: o.code,
    createdAt: o.createdAt,
    customer: o.customer.name,
    /** Bentuk 628xx untuk tautan. */
    waNumber: o.customer.phone,
    phone: formatPhone(o.customer.phone),
    status: o.status,
    total: Number(o.total),
    paid: Number(o.paidAmount),
    remaining: Number(o.total) - Number(o.paidAmount),
  }));
}

/** Pilihan filter: owner dan semua kasir, termasuk yang sudah nonaktif. */
export async function listReceivers(db: Db) {
  const users = await db.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
  return users.map((u) => ({ id: String(u.id), name: u.name }));
}

export const CHART_DAYS = 30;

/** Angka dasbor owner (F9). */
export async function dashboard(db: Db, now = new Date()) {
  const today = wibDay(now);
  const chartFrom = addDays(today, 1 - CHART_DAYS);
  const month = monthStart(today);
  const week = weekStart(today);
  const from = month < chartFrom ? month : chartFrom;
  const recent = periodRange({ from: chartFrom, to: today });

  const [payments, top] = await Promise.all([
    db.payment.findMany({
      where: {
        paidAt: periodRange({ from, to: today }),
        order: { deletedAt: null },
      },
      select: { paidAt: true, amount: true },
    }),
    db.orderItem.groupBy({
      by: ["serviceId"],
      where: {
        order: {
          createdAt: recent,
          deletedAt: null,
          status: { not: "cancelled" },
        },
      },
      _sum: { subtotal: true, qty: true },
      orderBy: { _sum: { subtotal: "desc" } },
      take: 5,
    }),
  ]);
  const services = await db.service.findMany({
    where: { id: { in: top.map((t) => t.serviceId) } },
    select: { id: true, name: true, unit: true },
  });

  const perDay = new Map<string, number>();
  for (const { paidAt, amount } of payments) {
    const day = wibDay(paidAt);
    perDay.set(day, (perDay.get(day) ?? 0) + Number(amount));
  }
  const since = (start: string) =>
    [...perDay].reduce(
      (sum, [day, amount]) => (day >= start ? sum + amount : sum),
      0,
    );
  return {
    today,
    week,
    revenue: { today: since(today), week: since(week), month: since(month) },
    chart: Array.from({ length: CHART_DAYS }, (_, i) => {
      const day = addDays(chartFrom, i);
      return { day, amount: perDay.get(day) ?? 0 };
    }),
    /** Nilai sebelum diskon order. */
    topServices: top.map((t) => {
      const service = services.find((s) => s.id === t.serviceId)!;
      return {
        id: String(t.serviceId),
        name: service.name,
        unit: service.unit,
        qty: (t._sum.qty ?? 0).toString(),
        amount: Number(t._sum.subtotal ?? 0),
      };
    }),
  };
}

/** Jumlah cucian yang belum diambil, per status. */
export async function openOrderCounts(db: Db) {
  const groups = await db.order.groupBy({
    by: ["status"],
    where: { deletedAt: null, status: { in: [...EDITABLE_STATUSES, "done"] } },
    _count: true,
  });
  return Object.fromEntries(groups.map((g) => [g.status, g._count]));
}

/** Order masuk hari ini, tanpa yang dibatalkan. */
export function ordersToday(db: Db, now = new Date()) {
  const today = wibDay(now);
  return db.order.count({
    where: {
      createdAt: periodRange({ from: today, to: today }),
      deletedAt: null,
      status: { not: "cancelled" },
    },
  });
}
