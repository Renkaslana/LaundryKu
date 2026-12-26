import { formatRupiah } from "@/lib/format";
import {
  allowsFraction,
  calculateOrder,
  fromHundredths,
  parseDiscount,
  toHundredths,
} from "@/lib/order-calc";
import { canChangeStatus, STATUS_LABELS } from "@/lib/order-status";
import { paymentStatusFor } from "@/lib/payment";
import { wibDay } from "@/lib/period";
import {
  type ActionResult,
  type OrderInput,
  orderSchema,
  type PaymentInput,
  paymentSchema,
} from "@/lib/schemas";
import type { OrderDetail, OrderStatus, PaymentStatus } from "@/types";
import { mockStore, nextId } from "./mock/store";
import { failure } from "./result";

const NOT_FOUND = { ok: false, error: "Order tidak ditemukan" } as const;
/** Belum ada login di fase 1, jadi semua aksi dicatat atas nama pemilik. */
const CURRENT_USER = { id: "1", isOwner: true };

export type OrderFilter = {
  query?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  customerId?: string;
};

/** Yang terbaru di atas. */
export async function getOrders(
  filter: OrderFilter = {},
): Promise<OrderDetail[]> {
  const text = filter.query?.trim().toLowerCase() ?? "";
  return structuredClone(
    mockStore()
      .orders.filter(
        (o) =>
          (!filter.status || o.status === filter.status) &&
          (!filter.paymentStatus ||
            (o.paymentStatus === filter.paymentStatus &&
              o.status !== "cancelled")) &&
          (!filter.customerId || o.customerId === filter.customerId) &&
          (o.code.toLowerCase().includes(text) ||
            o.customer.name.toLowerCase().includes(text)),
      )
      .toReversed(),
  );
}

export async function getOrder(id: string): Promise<OrderDetail | null> {
  const order = mockStore().orders.find((o) => o.id === id);
  return order ? structuredClone(order) : null;
}

export async function createOrder(input: OrderInput): Promise<ActionResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return failure(parsed.error);
  const { orders, services, customers, laundry } = mockStore();
  const customer = customers.find((c) => c.id === parsed.data.customerId);
  if (!customer) return { ok: false, error: "Pelanggan tidak ditemukan" };

  const lines = [];
  for (const [index, { serviceId, qty }] of parsed.data.items.entries()) {
    const service = services.find((s) => s.id === serviceId && s.isActive);
    if (!service) return { ok: false, error: "Layanan sudah tidak aktif" };
    const hundredths = toHundredths(qty);
    if (!allowsFraction(service.unit) && hundredths % 100 !== 0) {
      const error = `Jumlah ${service.name} harus bilangan bulat`;
      return {
        ok: false,
        error,
        fieldErrors: { [`items.${index}.qty`]: [error] },
      };
    }
    lines.push({ service, qty: hundredths });
  }
  const { discountType, discountValue, notes } = parsed.data;
  const priced = calculateOrder(
    lines.map(({ service, qty }) => ({
      service: { ...service, minQty: toHundredths(service.minQty) },
      qty,
    })),
    parseDiscount(discountType, discountValue)!,
    toHundredths(laundry.weightRounding),
  );
  if (priced.total < 0) {
    const error = "Diskon melebihi subtotal";
    return { ok: false, error, fieldErrors: { discountValue: [error] } };
  }

  const now = new Date();
  const id = nextId(orders);
  const prefix = `${laundry.invoicePrefix}-${wibDay(now).slice(2, 7).replace("-", "")}-`;
  const last = Math.max(
    0,
    ...orders
      .filter((o) => o.code.startsWith(prefix))
      .map((o) => Number(o.code.slice(prefix.length))),
  );
  orders.push({
    id,
    laundryId: laundry.id,
    customerId: customer.id,
    code: `${prefix}${String(last + 1).padStart(4, "0")}`,
    publicToken: `mock${id.padStart(8, "0")}`,
    status: "received",
    paymentStatus: paymentStatusFor(priced.total, 0),
    subtotal: priced.subtotal,
    discount: priced.discount,
    total: priced.total,
    paidAmount: 0,
    notes: notes || null,
    estimatedDoneAt: new Date(
      now.getTime() +
        Math.max(...lines.map((l) => l.service.durationHours)) * 3_600_000,
    ),
    doneAt: null,
    pickedUpAt: null,
    cancelledAt: null,
    cancelReason: null,
    reminderCount: 0,
    createdById: CURRENT_USER.id,
    createdAt: now,
    customer,
    items: lines.map(({ service }, n) => ({
      id: `${id}-${n + 1}`,
      orderId: id,
      serviceId: service.id,
      serviceName: service.name,
      unit: service.unit,
      qty: fromHundredths(priced.items[n]!.qty),
      price: service.price,
      subtotal: priced.items[n]!.subtotal,
    })),
    payments: [],
    statusLogs: [
      {
        id: `${id}-1`,
        orderId: id,
        fromStatus: null,
        toStatus: "received",
        changedById: CURRENT_USER.id,
        createdAt: now,
      },
    ],
  });
  return { ok: true, id };
}

/** Semua atau tidak sama sekali, sama seperti server. */
export async function changeOrderStatus(
  ids: string[],
  to: OrderStatus,
): Promise<ActionResult> {
  const orders = mockStore().orders.filter((o) => ids.includes(o.id));
  if (orders.length === 0 || orders.length !== new Set(ids).size) {
    return NOT_FOUND;
  }
  const blocked = orders.find(
    (o) => !canChangeStatus(o.status, to, CURRENT_USER.isOwner),
  );
  if (blocked) {
    return {
      ok: false,
      error: `${blocked.code} berstatus ${STATUS_LABELS[blocked.status]}, tidak bisa diubah ke ${STATUS_LABELS[to]}`,
    };
  }
  const now = new Date();
  for (const order of orders) {
    order.statusLogs.push({
      id: `${order.id}-${order.statusLogs.length + 1}`,
      orderId: order.id,
      fromStatus: order.status,
      toStatus: to,
      changedById: CURRENT_USER.id,
      createdAt: now,
    });
    order.status = to;
    order.doneAt =
      to === "done" || to === "picked_up" ? (order.doneAt ?? now) : null;
    order.pickedUpAt = to === "picked_up" ? now : null;
  }
  return { ok: true };
}

export async function recordPayment(
  orderId: string,
  input: PaymentInput,
): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return failure(parsed.error);
  const order = mockStore().orders.find((o) => o.id === orderId);
  if (!order) return NOT_FOUND;
  if (order.status === "cancelled") {
    return { ok: false, error: "Order sudah dibatalkan" };
  }
  const amount = Number(parsed.data.amount);
  const remaining = order.total - order.paidAmount;
  if (remaining <= 0) return { ok: false, error: "Order ini sudah lunas" };
  if (amount > remaining) {
    const error = `Melebihi sisa tagihan ${formatRupiah(remaining)}`;
    return { ok: false, error, fieldErrors: { amount: [error] } };
  }
  const isCash = parsed.data.method === "cash";
  const cashReceived = Number(parsed.data.cashReceived) || amount;
  order.payments.push({
    id: `${order.id}-${order.payments.length + 1}`,
    laundryId: order.laundryId,
    orderId: order.id,
    amount,
    method: parsed.data.method,
    cashReceived: isCash ? cashReceived : null,
    change: isCash ? cashReceived - amount : null,
    proofPath: null,
    receivedById: CURRENT_USER.id,
    paidAt: new Date(),
  });
  order.paidAmount += amount;
  order.paymentStatus = paymentStatusFor(order.total, order.paidAmount);
  return { ok: true };
}
