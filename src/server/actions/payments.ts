"use server";

import { formatRupiah } from "@/lib/format";
import { paymentStatusFor } from "@/lib/payment";
import { type ActionResult, idSchema, paymentSchema } from "@/lib/schemas";
import {
  ORDER_NOT_FOUND,
  Rejected,
  runOrderAction,
  type Tx,
  TX_OPTIONS,
} from "../orders";
import { enqueueMessages } from "../queue";
import { createMessages } from "../services/whatsapp/messages";
import { invalid, requireTenant } from "../tenant";

/** Kunci baris order sampai transaksi selesai, lalu baca isinya yang terbaru. */
async function lockOrder(tx: Tx, id: bigint) {
  const where = { id, deletedAt: null };
  const { count } = await tx.order.updateMany({
    where,
    data: { updatedAt: new Date() },
  });
  if (count === 0) throw new Rejected(ORDER_NOT_FOUND);
  return tx.order.findUniqueOrThrow({ where });
}

/** Hitung ulang cache paidAmount dan status bayar dari tabel payments. */
async function refreshPaid(tx: Tx, order: { id: bigint; total: unknown }) {
  const { _sum } = await tx.payment.aggregate({
    where: { orderId: order.id },
    _sum: { amount: true },
  });
  const paid = Number(_sum.amount ?? 0);
  await tx.order.update({
    where: { id: order.id },
    data: {
      paidAmount: paid,
      paymentStatus: paymentStatusFor(Number(order.total), paid),
    },
  });
}

export async function recordPayment(
  orderId: string,
  input: unknown,
): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, user } = await requireTenant("owner", "cashier");
    const parsed = paymentSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const id = idSchema.safeParse(orderId);
    if (!id.success) return ORDER_NOT_FOUND;
    const { method } = parsed.data;
    const amount = Number(parsed.data.amount);
    const isCash = method === "cash";
    const cashReceived = Number(parsed.data.cashReceived) || amount;

    const messages = await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, id.data);
      if (order.status === "cancelled") {
        throw new Rejected({ ok: false, error: "Order sudah dibatalkan" });
      }
      const remaining = Number(order.total) - Number(order.paidAmount);
      if (remaining <= 0) {
        throw new Rejected({ ok: false, error: "Order ini sudah lunas" });
      }
      if (amount > remaining) {
        const error = `Melebihi sisa tagihan ${formatRupiah(remaining)}`;
        throw new Rejected({
          ok: false,
          error,
          fieldErrors: { amount: [error] },
        });
      }
      await tx.payment.create({
        data: {
          orderId: order.id,
          amount,
          method,
          cashReceived: isCash ? cashReceived : null,
          change: isCash ? cashReceived - amount : null,
          receivedById: user.id,
          paidAt: new Date(),
        },
      });
      await refreshPaid(tx, order);
      if (amount < remaining) return [];
      return createMessages(tx, "payment_received", [order.id]);
    }, TX_OPTIONS);
    await enqueueMessages(messages);
    return { ok: true };
  });
}

/** Koreksi salah catat atau uang dikembalikan. Khusus owner; isinya disimpan di log aktivitas. */
export async function deletePayment(paymentId: string): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, user } = await requireTenant("owner");
    const notFound = {
      ok: false,
      error: "Pembayaran tidak ditemukan",
    } as const;
    const id = idSchema.safeParse(paymentId);
    if (!id.success) return notFound;
    const payment = await db.payment.findUnique({ where: { id: id.data } });
    if (!payment) return notFound;

    await db.$transaction(async (tx) => {
      const order = await lockOrder(tx, payment.orderId);
      const { count } = await tx.payment.deleteMany({
        where: { id: payment.id },
      });
      if (count === 0) throw new Rejected(notFound);
      await refreshPaid(tx, order);
      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "payment.deleted",
          subjectType: "order",
          subjectId: order.id,
          changes: {
            amount: payment.amount.toFixed(0),
            method: payment.method,
            paidAt: payment.paidAt.toISOString(),
            receivedBy: String(payment.receivedById),
          },
        },
      });
    }, TX_OPTIONS);
    return { ok: true };
  });
}
