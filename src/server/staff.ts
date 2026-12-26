import { EDITABLE_STATUSES } from "@/lib/order-status";
import { METHOD_LABELS } from "@/lib/payment";
import { monthStart, type Period, periodRange, wibDay } from "@/lib/period";
import { formatDateTime, formatRupiah } from "@/lib/format";
import type { tenantDb } from "./db";

type Db = ReturnType<typeof tenantDb>;

/** Kasir tanpa email masuk memakai nomor WA; kolom email wajib unik, jadi diisi alamat ini. */
export const NO_EMAIL_DOMAIN = "@tanpa-email.invalid";

export const visibleEmail = (email: string) =>
  email.endsWith(NO_EMAIL_DOMAIN) ? "" : email;

const SELECT = {
  id: true,
  name: true,
  email: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
} as const;

export const listCashiers = (db: Db) =>
  db.user.findMany({
    where: { role: "cashier" },
    orderBy: [{ isActive: "desc" }, { name: "asc" }, { id: "asc" }],
    select: SELECT,
  });

export const getCashier = (db: Db, id: bigint) =>
  db.user.findFirst({ where: { id, role: "cashier" }, select: SELECT });

/** Ringkasan bulan ini dan riwayat terbaru seorang kasir (F10). */
export async function cashierActivity(db: Db, id: bigint, now = new Date()) {
  const today = wibDay(now);
  const month: Period = { from: monthStart(today), to: today };
  const range = periodRange(month);
  const TAKE = 30;
  const [orderCount, received, orders, payments] = await Promise.all([
    db.order.count({
      where: {
        createdById: id,
        createdAt: range,
        deletedAt: null,
        status: { in: [...EDITABLE_STATUSES, "done", "picked_up"] },
      },
    }),
    db.payment.aggregate({
      where: { receivedById: id, paidAt: range, order: { deletedAt: null } },
      _count: true,
      _sum: { amount: true },
    }),
    db.order.findMany({
      where: { createdById: id, deletedAt: null },
      orderBy: { id: "desc" },
      take: TAKE,
      select: { id: true, code: true, createdAt: true, total: true },
    }),
    db.payment.findMany({
      where: { receivedById: id, order: { deletedAt: null } },
      orderBy: { id: "desc" },
      take: TAKE,
      select: {
        id: true,
        amount: true,
        method: true,
        paidAt: true,
        order: { select: { id: true, code: true } },
      },
    }),
  ]);
  const history = [
    ...orders.map((o) => ({
      key: `o${o.id}`,
      at: o.createdAt,
      orderId: String(o.id),
      text: `Membuat order ${o.code}`,
      amount: formatRupiah(o.total.toFixed(0)),
    })),
    ...payments.map((p) => ({
      key: `p${p.id}`,
      at: p.paidAt,
      orderId: String(p.order.id),
      text: `Mencatat pembayaran ${METHOD_LABELS[p.method]} ${p.order.code}`,
      amount: formatRupiah(p.amount.toFixed(0)),
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, TAKE)
    .map(({ at, ...item }) => ({ ...item, time: formatDateTime(at) }));
  return {
    orderCount,
    paymentCount: received._count,
    paymentAmount: Number(received._sum.amount ?? 0),
    history,
  };
}
