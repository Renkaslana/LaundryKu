import {
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { maskName } from "@/lib/mask";
import { buildTimeline } from "@/lib/order-status";
import { prisma } from "./prisma";

/**
 * Halaman status publik (F7). Satu-satunya pembacaan order tanpa sesi: token acak menggantikan
 * login, jadi laundry diturunkan dari order-nya, bukan dari input. Kolom dipilih satu per satu;
 * jangan menambah nomor HP, catatan, nama kasir, atau alasan batal.
 */
export async function getPublicOrder(token: string) {
  if (!/^[0-9A-Za-z]{12}$/.test(token)) return null;
  const order = await prisma.order.findFirst({
    where: {
      publicToken: token,
      deletedAt: null,
      laundry: { deletedAt: null },
    },
    select: {
      code: true,
      status: true,
      paymentStatus: true,
      total: true,
      discount: true,
      paidAmount: true,
      estimatedDoneAt: true,
      customer: { select: { name: true } },
      items: {
        orderBy: { id: "asc" },
        select: { serviceName: true, qty: true, unit: true, subtotal: true },
      },
      statusLogs: {
        orderBy: { id: "asc" },
        select: { toStatus: true, createdAt: true },
      },
      laundry: {
        select: {
          name: true,
          phone: true,
          address: true,
          openingHours: true,
          logoPath: true,
          qrisPath: true,
          bankName: true,
          bankAccountName: true,
          bankAccountNumber: true,
        },
      },
    },
  });
  if (!order) return null;

  const remaining = order.total.minus(order.paidAmount);
  const cancelled = order.status === "cancelled";
  return {
    code: order.code,
    status: order.status,
    paymentStatus: order.paymentStatus,
    customerName: maskName(order.customer.name),
    estimatedDoneAt: formatDateTime(order.estimatedDoneAt),
    items: order.items.map((item) => ({
      name: item.serviceName,
      qty: `${formatQty(item.qty.toString())} ${UNIT_LABELS[item.unit]}`,
      subtotal: formatRupiah(item.subtotal.toFixed(0)),
    })),
    discount: order.discount.isZero()
      ? null
      : formatRupiah(order.discount.toFixed(0)),
    total: formatRupiah(order.total.toFixed(0)),
    paid: order.paidAmount.isZero()
      ? null
      : formatRupiah(order.paidAmount.toFixed(0)),
    /** null jika tidak ada yang perlu dibayar. */
    remaining:
      cancelled || remaining.lessThanOrEqualTo(0)
        ? null
        : formatRupiah(remaining.toFixed(0)),
    timeline: buildTimeline(order.status, order.statusLogs).map((step) => ({
      ...step,
      at: step.at && formatDateTime(step.at),
    })),
    laundry: order.laundry,
  };
}
