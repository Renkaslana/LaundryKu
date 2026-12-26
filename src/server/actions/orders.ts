"use server";

import { z } from "zod";
import { OrderStatus } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { paymentStatusFor } from "@/lib/payment";
import { formatPhone } from "@/lib/phone";
import {
  canChangeStatus,
  EDITABLE_STATUSES,
  STATUS_LABELS,
} from "@/lib/order-status";
import {
  type ActionResult,
  cancelSchema,
  idSchema,
  orderSchema,
} from "@/lib/schemas";
import {
  createPublicToken,
  nextOrderCode,
  ORDER_NOT_FOUND as NOT_FOUND,
  priceOrder,
  Rejected,
  runOrderAction,
  TX_OPTIONS,
} from "../orders";
import type { tenantDb } from "../db";
import { customerSearch } from "../queries";
import { enqueueMessages } from "../queue";
import { createMessages } from "../services/whatsapp/messages";
import { invalid, requireTenant, requireTenantRead } from "../tenant";

const CUSTOMER_NOT_FOUND = {
  ok: false,
  error: "Pelanggan tidak ditemukan",
  fieldErrors: { customerId: ["Pelanggan tidak ditemukan"] },
} satisfies ActionResult;
const STALE = {
  ok: false,
  error: "Order baru saja diubah orang lain. Muat ulang halaman.",
} as const;

function pricingError(priced: { error: string; field?: string }): ActionResult {
  return {
    ok: false,
    error: priced.error,
    fieldErrors: priced.field ? { [priced.field]: [priced.error] } : undefined,
  };
}

export async function createOrder(input: unknown): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, laundryId, user } = await requireTenant("owner", "cashier");
    const parsed = orderSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const customerId = BigInt(parsed.data.customerId);
    if (!(await db.customer.findUnique({ where: { id: customerId } }))) {
      return CUSTOMER_NOT_FOUND;
    }
    const priced = await priceOrder(db, laundryId, parsed.data);
    if (priced.error !== undefined) return pricingError(priced);
    const { items, durationHours, ...amounts } = priced;

    const { order, messages } = await db.$transaction(async (tx) => {
      const now = new Date();
      const order = await tx.order.create({
        data: {
          ...amounts,
          paymentStatus: paymentStatusFor(amounts.total, 0),
          customerId,
          createdById: user.id,
          code: await nextOrderCode(tx, laundryId, now),
          publicToken: createPublicToken(),
          notes: parsed.data.notes || null,
          createdAt: now,
          estimatedDoneAt: new Date(now.getTime() + durationHours * 3_600_000),
          items: { create: items },
          statusLogs: {
            create: { toStatus: "received", changedById: user.id },
          },
        },
      });
      const messages = await createMessages(tx, "order_received", [order.id]);
      return { order, messages };
    }, TX_OPTIONS);
    await enqueueMessages(messages);
    return { ok: true, id: String(order.id) };
  });
}

export async function updateOrder(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, laundryId, user } = await requireTenant("owner", "cashier");
    const parsed = orderSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const orderId = idSchema.safeParse(id);
    if (!orderId.success) return NOT_FOUND;
    const where = { id: orderId.data, deletedAt: null };
    const before = await db.order.findUnique({
      where,
      include: { items: true },
    });
    if (!before) return NOT_FOUND;
    if (!EDITABLE_STATUSES.includes(before.status)) {
      return {
        ok: false,
        error: `Order yang sudah ${STATUS_LABELS[before.status].toLowerCase()} tidak bisa diubah`,
      };
    }
    const customerId = BigInt(parsed.data.customerId);
    if (!(await db.customer.findUnique({ where: { id: customerId } }))) {
      return CUSTOMER_NOT_FOUND;
    }
    const priced = await priceOrder(db, laundryId, parsed.data, before.items);
    if (priced.error !== undefined) return pricingError(priced);
    const { items, durationHours, ...amounts } = priced;
    const paid = Number(before.paidAmount);
    if (amounts.total < paid) {
      return {
        ok: false,
        error: `Total baru lebih kecil dari yang sudah dibayar (${formatRupiah(paid)}). Minta pemilik menghapus pembayarannya dulu.`,
      };
    }

    await db.$transaction(async (tx) => {
      // updatedAt sebagai penanda versi: gagal jika order berubah sejak dibaca di atas.
      const { count } = await tx.order.updateMany({
        where: { ...where, updatedAt: before.updatedAt },
        data: {
          ...amounts,
          paymentStatus: paymentStatusFor(amounts.total, paid),
          customerId,
          notes: parsed.data.notes || null,
          estimatedDoneAt: new Date(
            before.createdAt.getTime() + durationHours * 3_600_000,
          ),
        },
      });
      if (count === 0) throw new Rejected(STALE);
      await tx.orderItem.deleteMany({ where: { orderId: before.id } });
      await tx.orderItem.createMany({
        data: items.map((item) => ({ ...item, orderId: before.id })),
      });
      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "order.updated",
          subjectType: "order",
          subjectId: before.id,
          changes: {
            total: { from: before.total.toFixed(0), to: String(amounts.total) },
          },
        },
      });
    }, TX_OPTIONS);
    return { ok: true, id };
  });
}

const statusChangeSchema = z.object({
  ids: z.array(idSchema).min(1).max(100),
  to: z.enum(OrderStatus),
});

/**
 * Ubah status satu atau banyak order (F6). Semua atau tidak sama sekali: jika satu saja tidak
 * boleh, tidak ada yang berubah.
 */
export async function changeOrderStatus(
  ids: string[],
  to: OrderStatus,
): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, user } = await requireTenant("owner", "cashier");
    const parsed = statusChangeSchema.safeParse({ ids: [...new Set(ids)], to });
    if (!parsed.success) return { ok: false, error: "Pilihan tidak valid" };
    const orders = await db.order.findMany({
      where: { id: { in: parsed.data.ids }, deletedAt: null },
      orderBy: { id: "asc" }, // urutan kunci tetap, mencegah deadlock antar aksi massal
    });
    if (orders.length !== parsed.data.ids.length) return NOT_FOUND;
    const blocked = orders.find(
      (o) => !canChangeStatus(o.status, to, user.role === "owner"),
    );
    if (blocked) {
      return {
        ok: false,
        error: `${blocked.code} berstatus ${STATUS_LABELS[blocked.status]}, tidak bisa diubah ke ${STATUS_LABELS[to]}`,
      };
    }

    const messages = await db.$transaction(async (tx) => {
      const now = new Date();
      for (const order of orders) {
        const finished = to === "done" || to === "picked_up";
        const { count } = await tx.order.updateMany({
          where: { id: order.id, status: order.status },
          data: {
            status: to,
            doneAt: finished ? (order.doneAt ?? now) : null,
            pickedUpAt: to === "picked_up" ? now : null,
          },
        });
        if (count === 0) throw new Rejected(STALE);
        await tx.orderStatusLog.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: to,
            changedById: user.id,
          },
        });
      }
      if (to !== "done") return [];
      // Mundur dari "Diambil" adalah koreksi; pelanggan sudah pernah diberi tahu.
      const finished = orders.filter((o) => o.status !== "picked_up");
      return createMessages(
        tx,
        "order_done",
        finished.map((o) => o.id),
      );
    }, TX_OPTIONS);
    await enqueueMessages(messages);
    return { ok: true };
  });
}

export async function cancelOrder(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runOrderAction(async () => {
    const { db, user } = await requireTenant("owner");
    const parsed = cancelSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const orderId = idSchema.safeParse(id);
    if (!orderId.success) return NOT_FOUND;
    const order = await db.order.findUnique({
      where: { id: orderId.data, deletedAt: null },
    });
    if (!order) return NOT_FOUND;
    if (order.status === "cancelled") {
      return { ok: false, error: "Order sudah dibatalkan" };
    }
    // Uang yang dikembalikan harus tercatat dulu, supaya omzet dan piutang tetap benar.
    if (!order.paidAmount.isZero()) {
      return {
        ok: false,
        error: "Order ini sudah dibayar. Hapus pembayarannya dulu.",
      };
    }
    await db.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { id: order.id, status: order.status, paidAmount: 0 },
        data: {
          status: "cancelled",
          cancelledAt: new Date(),
          cancelReason: parsed.data.reason,
        },
      });
      if (count === 0) throw new Rejected(STALE);
      await tx.orderStatusLog.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: "cancelled",
          changedById: user.id,
        },
      });
      await tx.activityLog.create({
        data: {
          userId: user.id,
          action: "order.cancelled",
          subjectType: "order",
          subjectId: order.id,
          changes: { from: order.status, reason: parsed.data.reason },
        },
      });
    });
    return { ok: true };
  });
}

export type CustomerOption = { id: string; name: string; phone: string };

/** Autocomplete pelanggan di form order. Tanpa kata kunci: 3 pelanggan yang terakhir order. */
export async function searchCustomers(
  query: string,
): Promise<CustomerOption[]> {
  const { db } = await requireTenantRead("owner", "cashier");
  const text = String(query).trim().slice(0, 100);
  const customers = text
    ? await db.customer.findMany({
        where: customerSearch(text),
        orderBy: [{ name: "asc" }, { id: "asc" }],
        take: 6,
      })
    : await recentCustomers(db);
  return customers.map((c) => ({
    id: String(c.id),
    name: c.name,
    phone: formatPhone(c.phone),
  }));
}

async function recentCustomers(db: ReturnType<typeof tenantDb>) {
  const orders = await db.order.findMany({
    where: { deletedAt: null },
    orderBy: { id: "desc" },
    take: 20,
    select: { customer: true },
  });
  const seen = new Map(orders.map((o) => [o.customer.id, o.customer]));
  return [...seen.values()].slice(0, 3);
}
