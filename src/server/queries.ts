import type { OrderService } from "@/components/app/order-form";
import type { NotificationRow } from "@/components/app/notification-list";
import type { OrderRow } from "@/components/app/orders-manager";
import type { ServiceRow } from "@/components/app/services-manager";
import type { Order, OrderItem } from "@/generated/prisma/client";
import { formatDateTime, formatQty, UNIT_LABELS } from "@/lib/format";
import { toHundredths } from "@/lib/order-calc";
import { EDITABLE_STATUSES } from "@/lib/order-status";
import { EVENT_LIST, MESSAGE_EVENTS } from "@/lib/whatsapp";
import type { tenantDb } from "./db";

type Db = ReturnType<typeof tenantDb>;

/** Decimal dan bigint diubah ke string supaya bisa dikirim ke komponen client. */
export async function listServices(db: Db): Promise<ServiceRow[]> {
  const services = await db.service.findMany({
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { id: "asc" }],
  });
  return services.map((s) => ({
    id: String(s.id),
    name: s.name,
    unit: s.unit,
    price: s.price.toFixed(0),
    durationHours: String(s.durationHours),
    minQty: s.minQty.toString().replace(".", ","),
    isActive: s.isActive,
  }));
}

export async function getSettings(db: Db, laundryId: bigint) {
  const l = await db.laundry.findUniqueOrThrow({ where: { id: laundryId } });
  return {
    logoPath: l.logoPath,
    qrisPath: l.qrisPath,
    profile: {
      name: l.name,
      phone: l.phone,
      address: l.address ?? "",
      openingHours: l.openingHours ?? "",
    },
    bank: {
      bankName: l.bankName ?? "",
      bankAccountName: l.bankAccountName ?? "",
      bankAccountNumber: l.bankAccountNumber ?? "",
    },
    receipt: {
      invoicePrefix: l.invoicePrefix,
      weightRounding: l.weightRounding.toString() as "0.1" | "0.5" | "1",
      receiptFooter: l.receiptFooter ?? "",
    },
  };
}

/** Filter nama atau nomor. "0812-34" dan "+62 812 34" dicari sebagai 6281234. */
export function customerSearch(query: string) {
  if (!query) return {};
  const digits = /^[\d\s()+-]+$/.test(query)
    ? query.replace(/\D/g, "").replace(/^0/, "62")
    : "";
  return {
    OR: [
      { name: { contains: query, mode: "insensitive" as const } },
      ...(digits ? [{ phone: { contains: digits } }] : []),
    ],
  };
}

type OrderListItem = Pick<
  Order,
  | "id"
  | "code"
  | "status"
  | "total"
  | "paymentStatus"
  | "estimatedDoneAt"
  | "pickedUpAt"
  | "createdAt"
> & {
  customer: { name: string };
  items: Pick<OrderItem, "serviceName" | "unit" | "qty">[];
};

export const ORDER_LIST_INCLUDE = {
  customer: { select: { name: true } },
  items: { orderBy: { id: "asc" } },
} as const;

export function toOrderRow(order: OrderListItem, now: Date): OrderRow {
  const inProgress = EDITABLE_STATUSES.includes(order.status);
  return {
    id: String(order.id),
    code: order.code,
    customerName: order.customer.name,
    summary: order.items
      .map(
        (i) =>
          `${formatQty(i.qty.toString())} ${UNIT_LABELS[i.unit]} ${i.serviceName}`,
      )
      .join(", "),
    total: order.total.toFixed(0),
    status: order.status,
    paymentStatus: order.paymentStatus,
    timing: inProgress
      ? `Estimasi ${formatDateTime(order.estimatedDoneAt)}`
      : `Masuk ${formatDateTime(order.createdAt)}`,
    late: inProgress && order.estimatedDoneAt < now,
  };
}

/** Layanan untuk form order: yang aktif, ditambah snapshot layanan yang sudah ada di order. */
export async function listOrderServices(
  db: Db,
  existing: Pick<
    OrderItem,
    "serviceId" | "serviceName" | "unit" | "price"
  >[] = [],
): Promise<OrderService[]> {
  const services = await db.service.findMany({
    where: {
      OR: [
        { isActive: true },
        { id: { in: existing.map((i) => i.serviceId) } },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  return services.map((service) => {
    const old = existing.find((i) => i.serviceId === service.id);
    return {
      id: String(service.id),
      name: old?.serviceName ?? service.name,
      unit: old?.unit ?? service.unit,
      price: Number((old ?? service).price.toFixed(0)),
      minQty: toHundredths(service.minQty.toString()),
      durationHours: service.durationHours,
    };
  });
}

/** Piutang (F8.5): order yang belum lunas dan tidak dibatalkan. */
export const RECEIVABLE_WHERE = {
  deletedAt: null,
  status: { not: "cancelled" },
  paymentStatus: { not: "paid" },
} as const;

export async function receivableSummary(db: Db) {
  const { _sum, _count } = await db.order.aggregate({
    where: RECEIVABLE_WHERE,
    _sum: { total: true, paidAmount: true },
    _count: true,
  });
  return {
    count: _count,
    amount: Number(_sum.total ?? 0) - Number(_sum.paidAmount ?? 0),
  };
}

/** Token sengaja tidak ikut dibaca. */
export const getWaDevice = (db: Db) =>
  db.waDevice.findFirst({
    select: { phone: true, status: true, lastCheckedAt: true },
  });

/** Template laundry, atau teks bawaan jika belum pernah diubah. */
export async function listTemplates(db: Db) {
  const saved = await db.messageTemplate.findMany();
  return EVENT_LIST.map((event) => {
    const own = saved.find((t) => t.event === event);
    return {
      event,
      body: own?.body ?? MESSAGE_EVENTS[event].body,
      isActive: own?.isActive ?? true,
    };
  });
}

export async function listNotifications(
  db: Db,
  { orderId, take = 20 }: { orderId?: bigint; take?: number } = {},
): Promise<NotificationRow[]> {
  const rows = await db.notification.findMany({
    where: { orderId },
    orderBy: { id: "desc" },
    take,
    include: { order: { include: { customer: { select: { name: true } } } } },
  });
  return rows.map((n, i) => ({
    id: String(n.id),
    // Yang sudah dikirim ulang (ada baris lebih baru) tidak perlu tombol lagi.
    canResend:
      n.status === "failed" &&
      n.order !== null &&
      !rows
        .slice(0, i)
        .some((m) => m.orderId === n.orderId && m.event === n.event),
    event: n.event,
    status: n.status,
    error: n.error,
    time: formatDateTime(n.sentAt ?? n.createdAt),
    order: n.order && {
      id: String(n.order.id),
      code: n.order.code,
      customerName: n.order.customer.name,
    },
  }));
}
