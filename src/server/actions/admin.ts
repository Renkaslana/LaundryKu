"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { formatDate } from "@/lib/format";
import {
  type ActionResult,
  extendSchema,
  idSchema,
  planSchema,
  rejectPaymentSchema,
} from "@/lib/schemas";
import { effectiveStatus, renewedEnd } from "@/lib/subscription";
import { notifyOwners, requireAdmin } from "../admin";
import { invalid, runAction } from "../tenant";

const DAY = 86_400_000;
const PAYMENT_DONE = {
  ok: false,
  error: "Bukti ini sudah diproses. Muat ulang halaman.",
} as const;
const NOT_FOUND = { ok: false, error: "Laundry tidak ditemukan" } as const;

const refresh = () => {
  revalidatePath("/admin", "layout");
  revalidatePath("/app", "layout");
};

/** Kunci baris laundry: dua admin yang memproses bersamaan tidak saling menimpa. */
const lockLaundry = (tx: Prisma.TransactionClient, id: bigint) =>
  tx.$queryRaw`SELECT 1 FROM laundries WHERE id = ${id} FOR UPDATE`;

const latest = (tx: Prisma.TransactionClient, laundryId: bigint) =>
  tx.subscription.findFirstOrThrow({
    where: { laundryId },
    orderBy: { endsAt: "desc" },
    include: { plan: true },
  });

/** Terima bukti bayar dan perpanjang masa aktif (F12). */
export async function approvePayment(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireAdmin();
    const paymentId = idSchema.safeParse(id);
    if (!paymentId.success) return PAYMENT_DONE;
    const now = new Date();
    const result = await db.$transaction(async (tx) => {
      // Diklaim dulu, jadi klik ganda atau dua admin tidak memperpanjang dua kali.
      const { count } = await tx.subscriptionPayment.updateMany({
        where: { id: paymentId.data, status: "pending" },
        data: { status: "approved", reviewedById: user.id, reviewedAt: now },
      });
      if (count === 0) return null;
      const payment = await tx.subscriptionPayment.findUniqueOrThrow({
        where: { id: paymentId.data },
        include: { plan: true },
      });
      const { laundryId, plan, months } = payment;
      await lockLaundry(tx, laundryId);
      const current = await latest(tx, laundryId);
      const endsAt = renewedEnd({
        status: current.status,
        endsAt: current.endsAt,
        oldPrice: Number(current.plan.priceMonthly),
        newPrice: Number(plan.priceMonthly),
        months,
        now,
      });
      await tx.subscription.update({
        where: { id: current.id },
        data: { planId: plan.id, status: "active", endsAt, lastReminder: null },
      });
      await tx.activityLog.create({
        data: {
          laundryId,
          userId: user.id,
          action: "admin.payment_approved",
          subjectType: "subscription_payment",
          subjectId: payment.id,
          changes: {
            plan: plan.name,
            from: current.endsAt.toISOString(),
            to: endsAt.toISOString(),
          },
        },
      });
      return { laundryId, planName: plan.name, endsAt };
    });
    if (!result) return PAYMENT_DONE;
    await notifyOwners(
      result.laundryId,
      "Pembayaran langganan diterima",
      `Pembayaran Anda sudah kami terima. Paket ${result.planName} aktif sampai ${formatDate(result.endsAt)}. Terima kasih.`,
    );
    refresh();
    return { ok: true };
  });
}

export async function rejectPayment(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireAdmin();
    const paymentId = idSchema.safeParse(id);
    if (!paymentId.success) return PAYMENT_DONE;
    const parsed = rejectPaymentSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { note } = parsed.data;
    const laundryId = await db.$transaction(async (tx) => {
      const { count } = await tx.subscriptionPayment.updateMany({
        where: { id: paymentId.data, status: "pending" },
        data: {
          status: "rejected",
          note,
          reviewedById: user.id,
          reviewedAt: new Date(),
        },
      });
      if (count === 0) return null;
      const payment = await tx.subscriptionPayment.findUniqueOrThrow({
        where: { id: paymentId.data },
      });
      await tx.activityLog.create({
        data: {
          laundryId: payment.laundryId,
          userId: user.id,
          action: "admin.payment_rejected",
          subjectType: "subscription_payment",
          subjectId: payment.id,
          changes: { note },
        },
      });
      return payment.laundryId;
    });
    if (!laundryId) return PAYMENT_DONE;
    await notifyOwners(
      laundryId,
      "Bukti bayar langganan ditolak",
      `Bukti bayar Anda belum bisa kami terima: ${note}\n\nSilakan kirim ulang di halaman Langganan.`,
    );
    refresh();
    return { ok: true };
  });
}

/** Tambah hari secara manual: perpanjangan tanpa bukti atau masa coba tambahan. */
export async function extendSubscription(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireAdmin();
    const laundryId = idSchema.safeParse(id);
    if (!laundryId.success) return NOT_FOUND;
    const parsed = extendSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { kind, note } = parsed.data;
    const planId = idSchema.safeParse(parsed.data.planId);
    const plan = planId.success
      ? await db.plan.findUnique({ where: { id: planId.data } })
      : null;
    if (!plan) return { ok: false, error: "Paket tidak ditemukan" };
    const laundry = await db.laundry.findFirst({
      where: { id: laundryId.data, deletedAt: null },
      select: { id: true },
    });
    if (!laundry) return NOT_FOUND;
    await db.$transaction(async (tx) => {
      await lockLaundry(tx, laundry.id);
      const current = await latest(tx, laundry.id);
      const now = new Date();
      const isOpen = ["trial", "active"].includes(
        effectiveStatus(current, now),
      );
      const endsAt = new Date(
        (isOpen ? current.endsAt : now).getTime() +
          Number(parsed.data.days) * DAY,
      );
      await tx.subscription.update({
        where: { id: current.id },
        data: {
          planId: plan.id,
          status: kind,
          endsAt,
          lastReminder: null,
          ...(kind === "trial" && { trialEndsAt: endsAt }),
        },
      });
      await tx.activityLog.create({
        data: {
          laundryId: laundry.id,
          userId: user.id,
          action: "admin.subscription_extended",
          subjectType: "subscription",
          subjectId: current.id,
          changes: {
            kind,
            plan: plan.name,
            note,
            from: current.endsAt.toISOString(),
            to: endsAt.toISOString(),
          },
        },
      });
    });
    refresh();
    return { ok: true };
  });
}

/** Nonaktif: pemilik dan kasir tidak bisa membuka aplikasi, pesan WhatsApp berhenti. */
export async function setLaundryActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireAdmin();
    const laundryId = idSchema.safeParse(id);
    if (!laundryId.success) return NOT_FOUND;
    const next = isActive === true ? "active" : "suspended";
    const changed = await db.$transaction(async (tx) => {
      const { count } = await tx.laundry.updateMany({
        where: { id: laundryId.data, deletedAt: null },
        data: { status: next },
      });
      if (count === 0) return false;
      await tx.activityLog.create({
        data: {
          laundryId: laundryId.data,
          userId: user.id,
          action:
            next === "active"
              ? "admin.laundry_activated"
              : "admin.laundry_suspended",
          subjectType: "laundry",
          subjectId: laundryId.data,
        },
      });
      return true;
    });
    if (!changed) return NOT_FOUND;
    refresh();
    return { ok: true };
  });
}

/** Harga baru berlaku untuk pembayaran berikutnya; bukti yang sudah dikirim memakai harga lama. */
export async function updatePlan(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireAdmin();
    const planId = idSchema.safeParse(id);
    const plan = planId.success
      ? await db.plan.findUnique({ where: { id: planId.data } })
      : null;
    if (!plan) return { ok: false, error: "Paket tidak ditemukan" };
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { priceMonthly, maxCashiers, isActive, features } = parsed.data;
    await db.plan.update({
      where: { id: plan.id },
      data: {
        priceMonthly,
        maxCashiers: maxCashiers === "" ? null : Number(maxCashiers),
        isActive,
        // Kunci lain (fitur yang belum dibuat) dipertahankan.
        features: { ...(plan.features as object), ...features },
      },
    });
    refresh();
    return { ok: true };
  });
}
