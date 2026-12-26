import type { MessageEvent, NotificationEvent } from "@/generated/prisma/enums";
import type {
  Customer,
  Laundry,
  Order,
  OrderItem,
} from "@/generated/prisma/client";
import {
  formatDate,
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { MESSAGE_EVENTS, renderTemplate } from "@/lib/whatsapp";
import type { Tx } from "../../orders";
import { statusUrl } from "../../receipt";

const MAX_ITEMS = 5;

function summarizeItems(items: OrderItem[]) {
  const names = items
    .slice(0, MAX_ITEMS)
    .map(
      (item) =>
        `${formatQty(item.qty.toString())} ${UNIT_LABELS[item.unit]} ${item.serviceName}`,
    );
  const rest = items.length - names.length;
  return [...names, ...(rest > 0 ? [`${rest} layanan lain`] : [])].join(", ");
}

/** Isi pesan dari template laundry, untuk pesan otomatis maupun yang dikirim sendiri. */
export function messageBody(
  event: MessageEvent,
  template: { body: string } | null | undefined,
  laundry: Pick<Laundry, "name" | "address">,
  order: Order & { customer: Pick<Customer, "name">; items: OrderItem[] },
) {
  const remaining = order.total.minus(order.paidAmount);
  return renderTemplate(template?.body ?? MESSAGE_EVENTS[event].body, {
    nama: order.customer.name,
    laundry: laundry.name,
    kode: order.code,
    total: formatRupiah(order.total.toFixed(0)),
    sisa_tagihan: remaining.isZero()
      ? "Lunas"
      : formatRupiah(remaining.toFixed(0)),
    estimasi: formatDateTime(order.estimatedDoneAt),
    link: statusUrl(order.publicToken),
    alamat: laundry.address ?? "",
    ringkasan_item: summarizeItems(order.items),
    tanggal: formatDate(order.createdAt),
  });
}

/** Pesan yang cocok dengan keadaan order sekarang; null jika tidak ada. */
export function messageEventFor({
  status,
  paymentStatus,
}: Pick<Order, "status" | "paymentStatus">): MessageEvent | null {
  if (status === "cancelled") return null;
  if (status === "done") return "order_done";
  if (status !== "picked_up") return "order_received";
  return paymentStatus === "paid" ? "payment_received" : null;
}

/** Alasan pesan tidak lagi cocok dengan keadaan order, atau null jika masih boleh dikirim. */
export function obsoleteReason(
  event: NotificationEvent,
  order: Pick<Order, "status" | "paymentStatus" | "deletedAt">,
) {
  if (order.deletedAt || order.status === "cancelled") {
    return "Order sudah dibatalkan";
  }
  const waiting = event === "order_done" || event === "pickup_reminder";
  if (waiting && order.status !== "done") {
    return "Status order sudah berubah";
  }
  if (event === "payment_received" && order.paymentStatus !== "paid") {
    return "Order belum lunas";
  }
  return null;
}

/**
 * Tulis pesan ke tabel notifications di dalam transaksi pemicunya, lalu kirim id-nya ke
 * enqueueMessages() setelah transaksi selesai. Tidak membuat apa pun jika laundry belum
 * menghubungkan WhatsApp, event dimatikan (kecuali `manual`), atau pelanggan menolak pesan.
 */
export async function createMessages(
  tx: Tx,
  event: MessageEvent,
  orderIds: bigint[],
  { manual = false } = {},
): Promise<bigint[]> {
  if (orderIds.length === 0) return [];
  if (!(await tx.waDevice.findFirst({ select: { id: true } }))) return [];
  const template = await tx.messageTemplate.findFirst({ where: { event } });
  if (template && !template.isActive && !manual) return [];

  const laundry = await tx.laundry.findFirstOrThrow();
  const orders = await tx.order.findMany({
    where: {
      id: { in: orderIds },
      deletedAt: null,
      customer: { waOptOut: false },
    },
    include: { customer: true, items: { orderBy: { id: "asc" } } },
    orderBy: { id: "asc" },
  });
  if (orders.length === 0) return [];

  const created = await tx.notification.createManyAndReturn({
    select: { id: true },
    data: orders.map((order) => ({
      orderId: order.id,
      customerPhone: order.customer.phone,
      event,
      body: messageBody(event, template, laundry, order),
    })),
  });
  return created.map(({ id }) => id);
}
