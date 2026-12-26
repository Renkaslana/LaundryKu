import QRCode from "qrcode";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { METHOD_LABELS, PAYMENT_LABELS } from "@/lib/payment";
import { formatPhone } from "@/lib/phone";
import type { tenantDb } from "./db";

/** Link halaman status pelanggan (F7). */
export const statusUrl = (token: string) =>
  new URL(`/s/${token}`, process.env.BETTER_AUTH_URL).href;

/** Isi nota siap tampil, dipakai halaman cetak dan PDF supaya keduanya selalu sama. */
export async function getReceipt(
  db: ReturnType<typeof tenantDb>,
  laundryId: bigint,
  orderId: bigint,
) {
  const [laundry, order] = await Promise.all([
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
    db.order.findUnique({
      where: { id: orderId, deletedAt: null },
      include: {
        customer: true,
        items: { orderBy: { id: "asc" } },
        payments: { orderBy: { id: "asc" } },
      },
    }),
  ]);
  if (!order) return null;

  const money = (value: { toFixed(digits: number): string }) =>
    formatRupiah(value.toFixed(0));
  const remaining = order.total.minus(order.paidAmount);
  const totals: { label: string; value: string; strong?: boolean }[] = [];
  if (!order.discount.isZero()) {
    totals.push(
      { label: "Subtotal", value: money(order.subtotal) },
      { label: "Diskon", value: `-${money(order.discount)}` },
    );
  }
  totals.push({ label: "Total", value: money(order.total), strong: true });
  for (const payment of order.payments) {
    totals.push({
      label: `${METHOD_LABELS[payment.method]} ${formatDateTime(payment.paidAt)}`,
      value: money(payment.amount),
    });
    if (payment.change && !payment.change.isZero()) {
      totals.push(
        { label: "Uang diterima", value: money(payment.cashReceived!) },
        { label: "Kembalian", value: money(payment.change) },
      );
    }
  }
  if (order.status !== "cancelled" && remaining.greaterThan(0)) {
    totals.push({
      label: "Sisa tagihan",
      value: money(remaining),
      strong: true,
    });
  }

  return {
    laundry: {
      name: laundry.name,
      address: laundry.address,
      phone: formatPhone(laundry.phone),
      footer: laundry.receiptFooter,
    },
    code: order.code,
    info: [
      { label: "Pelanggan", value: order.customer.name },
      { label: "Masuk", value: formatDateTime(order.createdAt) },
      { label: "Estimasi", value: formatDateTime(order.estimatedDoneAt) },
    ],
    items: order.items.map((item) => ({
      id: String(item.id),
      name: item.serviceName,
      detail: `${formatQty(item.qty.toString())} ${UNIT_LABELS[item.unit]} x ${money(item.price)}`,
      subtotal: money(item.subtotal),
    })),
    totals,
    paymentLabel:
      order.status === "cancelled"
        ? "DIBATALKAN"
        : PAYMENT_LABELS[order.paymentStatus].toUpperCase(),
    notes: order.notes,
    statusUrl: statusUrl(order.publicToken),
  };
}

export type Receipt = NonNullable<Awaited<ReturnType<typeof getReceipt>>>;

const QR_OPTIONS = { margin: 2, errorCorrectionLevel: "M" } as const;

/** SVG supaya tajam di printer thermal. Dipasang lewat <img>, jadi tidak perlu HTML mentah. */
export async function qrSvgUrl(text: string) {
  const svg = await QRCode.toString(text, { ...QR_OPTIONS, type: "svg" });
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** PNG untuk PDF. */
export const qrPng = (text: string) =>
  QRCode.toBuffer(text, { ...QR_OPTIONS, width: 480 });
