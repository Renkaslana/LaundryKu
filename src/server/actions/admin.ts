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
  suspendSchema,
} from "@/lib/schemas";
import { extendedEnd, planChanges, renewedEnd } from "@/lib/subscription";
import { notifyOwners, requireAdmin } from "../admin";
import { planInput } from "../plan";
import { invalid, runAction } from "../tenant";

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
      const endsAt = extendedEnd(current, Number(parsed.data.days));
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
export async function suspendLaundry(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { user } = await requireAdmin();
    const parsed = suspendSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { note } = parsed.data;
    const result = await setLaundryStatus(user.id, id, "suspended", note);
    if (!result.ok) return result;
    await notifyOwners(
      result.laundryId,
      "Akun LaundryKu dinonaktifkan",
      `Akun laundry Anda kami nonaktifkan: ${note}\n\nData Anda tetap tersimpan. Hubungi admin LaundryKu untuk mengaktifkannya lagi.`,
      "/akun-nonaktif",
    );
    refresh();
    return { ok: true };
  });
}

export async function activateLaundry(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const { user } = await requireAdmin();
    const result = await setLaundryStatus(user.id, id, "active");
    if (!result.ok) return result;
    await notifyOwners(
      result.laundryId,
      "Akun LaundryKu aktif lagi",
      "Akun laundry Anda sudah kami aktifkan. Anda dan kasir bisa masuk seperti biasa.",
      "/app",
    );
    refresh();
    return { ok: true };
  });
}

async function setLaundryStatus(
  userId: bigint,
  id: string,
  status: "active" | "suspended",
  note?: string,
) {
  const { db } = await requireAdmin();
  const laundryId = idSchema.safeParse(id);
  if (!laundryId.success) return NOT_FOUND;
  return db.$transaction(async (tx) => {
    // Syarat status: klik ganda tidak mencatat dan mengirim email dua kali.
    const { count } = await tx.laundry.updateMany({
      where: {
        id: laundryId.data,
        deletedAt: null,
        status: status === "active" ? "suspended" : "active",
      },
      data: { status },
    });
    if (count === 0) {
      return {
        ok: false,
        error: "Statusnya sudah berubah. Muat ulang halaman.",
      } as const;
    }
    await tx.activityLog.create({
      data: {
        laundryId: laundryId.data,
        userId,
        action:
          status === "active"
            ? "admin.laundry_activated"
            : "admin.laundry_suspended",
        subjectType: "laundry",
        subjectId: laundryId.data,
        ...(note && { changes: { note } }),
      },
    });
    return { ok: true, laundryId: laundryId.data } as const;
  });
}

/** Harga baru berlaku untuk pembayaran berikutnya; bukti yang sudah dikirim memakai harga lama. */
export async function updatePlan(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireAdmin();
    const planId = idSchema.safeParse(id);
    const parsed = planSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { priceMonthly, isActive, features } = parsed.data;
    const maxCashiers =
      parsed.data.maxCashiers === "" ? null : Number(parsed.data.maxCashiers);
    const result = await db.$transaction(async (tx): Promise<ActionResult> => {
      // Semua paket dikunci: dua admin tidak bisa menutup paket terakhir bersamaan.
      await tx.$queryRaw`SELECT 1 FROM plans ORDER BY id FOR UPDATE`;
      const plans = await tx.plan.findMany();
      const plan = plans.find((p) => planId.success && p.id === planId.data);
      if (!plan) return { ok: false, error: "Paket tidak ditemukan" };
      if (!isActive && !plans.some((p) => p.isActive && p.id !== plan.id)) {
        return {
          ok: false,
          error:
            "Minimal satu paket harus bisa dipilih, supaya laundry tetap bisa berlangganan.",
        };
      }
      const changes = planChanges(planInput(plan), parsed.data);
      if (Object.keys(changes).length === 0) return { ok: true };
      await tx.plan.update({
        where: { id: plan.id },
        data: {
          priceMonthly,
          maxCashiers,
          isActive,
          // Kunci lain (fitur yang belum dibuat) dipertahankan.
          features: { ...(plan.features as object), ...features },
        },
      });
      await tx.planLog.create({
        data: { planId: plan.id, userId: user.id, changes },
      });
      return { ok: true };
    });
    if (result.ok) refresh();
    return result;
  });
}
