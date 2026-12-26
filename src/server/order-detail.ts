import type { OrderDetailView } from "@/components/app/order-detail";
import type { UserRole } from "@/generated/prisma/enums";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { EDITABLE_STATUSES, STATUS_LABELS } from "@/lib/order-status";
import { lowerFirst, orderTiming } from "@/lib/order-timing";
import { METHOD_LABELS } from "@/lib/payment";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { chatUrl } from "@/lib/whatsapp";
import type { tenantDb } from "./db";
import { currentSubscription } from "./plan";
import { getWaDevice, listNotifications, sendsDoneMessage } from "./queries";
import { statusUrl } from "./receipt";
import { messageBody, messageEventFor } from "./services/whatsapp/messages";

/** Isi detail order, sama untuk panel di laptop dan halaman penuh. null jika tidak ada. */
export async function getOrderDetail(
  db: ReturnType<typeof tenantDb>,
  user: { role: UserRole },
  rawId: unknown,
): Promise<OrderDetailView | null> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return null;
  const order = await db.order.findUnique({
    where: { id: id.data, deletedAt: null },
    include: {
      customer: true,
      items: { orderBy: { id: "asc" } },
      payments: {
        orderBy: { id: "asc" },
        include: { receivedBy: { select: { name: true } } },
      },
      statusLogs: {
        orderBy: { id: "desc" },
        include: { changedBy: { select: { name: true } } },
      },
    },
  });
  if (!order) return null;
  // Pelanggan yang menolak pesan hanya mendapat chat kosong.
  const event = order.customer.waOptOut ? null : messageEventFor(order);
  const [device, notifications, subscription, notifyDone, laundry, template] =
    await Promise.all([
      getWaDevice(db),
      listNotifications(db, { orderId: order.id }),
      currentSubscription(db),
      sendsDoneMessage(db),
      db.laundry.findFirstOrThrow({ select: { name: true, address: true } }),
      event && db.messageTemplate.findFirst({ where: { event } }),
    ]);
  const waDown = device?.status === "disconnected";
  const notify = notifyDone && !order.customer.waOptOut;
  // Langganan habis: tombol yang pasti ditolak server tidak ditampilkan.
  const canWrite = !isReadOnlyStatus(subscription?.status);
  const { customer, status } = order;
  const editable = EDITABLE_STATUSES.includes(status);
  const { text, late } = orderTiming(order, new Date());
  return {
    id: String(order.id),
    code: order.code,
    customerId: String(customer.id),
    customerName: customer.name,
    /** 628xx, untuk tautan chat dan telepon. */
    phone: customer.phone,
    phoneText: formatPhone(customer.phone),
    status,
    createdAt: formatDateTime(order.createdAt),
    timing: {
      text: editable && !late ? `Estimasi ${lowerFirst(text)}` : text,
      late,
    },
    paymentStatus: order.paymentStatus,
    remaining: Number(order.total) - Number(order.paidAmount),
    paid: Number(order.paidAmount),
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    total: Number(order.total),
    notes: order.notes,
    cancelReason: order.cancelReason,
    items: order.items.map((item) => ({
      id: String(item.id),
      name: item.serviceName,
      detail: `${formatQty(item.qty.toString())} ${UNIT_LABELS[item.unit]} × ${formatRupiah(item.price.toFixed(0))}`,
      subtotal: Number(item.subtotal),
    })),
    payments: order.payments.map((payment) => ({
      id: String(payment.id),
      summary: `${METHOD_LABELS[payment.method]} ${formatRupiah(payment.amount.toFixed(0))}`,
      note: `${formatDateTime(payment.paidAt)} oleh ${payment.receivedBy.name}${
        payment.change && !payment.change.isZero()
          ? `, kembalian ${formatRupiah(payment.change.toFixed(0))}`
          : ""
      }`,
    })),
    logs: order.statusLogs.map((log) => ({
      id: String(log.id),
      label: STATUS_LABELS[log.toStatus],
      by: log.changedBy.name,
      time: formatDateTime(log.createdAt),
    })),
    notifications: notifications.map((row) => ({
      ...row,
      canResend: row.canResend && canWrite,
    })),
    hasDevice: device !== null,
    waDown,
    waOptOut: customer.waOptOut,
    canSend:
      canWrite &&
      device !== null &&
      !customer.waOptOut &&
      status !== "cancelled",
    notify,
    chat: {
      url: chatUrl(
        customer.phone,
        event ? messageBody(event, template, laundry, order) : "",
      ),
      filled: event !== null,
      // Tidak ada yang mengabari otomatis, jadi kasir diingatkan untuk menekan sendiri.
      needed: status === "done" && event !== null && (!notify || waDown),
    },
    statusUrl: statusUrl(order.publicToken),
    canWrite,
    canEdit: canWrite && editable,
    isOwner: user.role === "owner",
  };
}
