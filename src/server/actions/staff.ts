"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import {
  type ActionResult,
  cashierEditSchema,
  cashierSchema,
  idSchema,
  newPasswordSchema,
} from "@/lib/schemas";
import { auth } from "../auth";
import { cashierLimit, currentSubscription } from "../plan";
import { prisma } from "../prisma";
import { NO_EMAIL_DOMAIN } from "../staff";
import {
  hasPrismaCode,
  invalid,
  requireTenant,
  requireTenantRead,
  runAction,
} from "../tenant";

/**
 * Akun login (tabel accounts dan sessions) tidak bisa disentuh lewat tenantDb(), jadi file ini
 * memakai prisma mentah. Setiap query wajib menyaring laundryId dari sesi dan role "cashier".
 */

const NOT_FOUND = { ok: false, error: "Kasir tidak ditemukan" } as const;

class LimitError extends Error {}

/** Kunci baris laundry supaya dua penambahan bersamaan tidak melewati batas paket. */
async function assertCapacity(
  tx: Prisma.TransactionClient,
  laundryId: bigint,
  limit: number | null,
) {
  await tx.$queryRaw`SELECT 1 FROM laundries WHERE id = ${laundryId} FOR UPDATE`;
  if (limit === null) return;
  const active = await tx.user.count({
    where: { laundryId, role: "cashier", isActive: true },
  });
  if (active >= limit) throw new LimitError();
}

/** Pesan untuk error yang bisa diperbaiki pengguna; sisanya dilempar lagi. */
function explain(error: unknown, limit: number | null): ActionResult {
  if (error instanceof LimitError) {
    return {
      ok: false,
      error: `Paket Anda memuat ${limit} kasir aktif. Nonaktifkan kasir lain atau pindah ke paket Pro.`,
    };
  }
  if (hasPrismaCode(error, "P2002")) {
    return {
      ok: false,
      error: "Nomor WhatsApp atau email ini sudah dipakai akun lain",
    };
  }
  throw error;
}

const log = (
  tx: Prisma.TransactionClient,
  laundryId: bigint,
  userId: bigint,
  action: string,
  cashierId: bigint,
) =>
  tx.activityLog.create({
    data: {
      laundryId,
      userId,
      action,
      subjectType: "user",
      subjectId: cashierId,
    },
  });

const emailFor = (email: string) =>
  email || `kasir-${randomBytes(8).toString("hex")}${NO_EMAIL_DOMAIN}`;

export async function createCashier(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user, laundryId } = await requireTenant("owner");
    const parsed = cashierSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { name, phone, email, password } = parsed.data;
    const hash = await (await auth.$context).password.hash(password);
    const limit = cashierLimit(await currentSubscription(db));
    try {
      await prisma.$transaction(async (tx) => {
        await assertCapacity(tx, laundryId, limit);
        const cashier = await tx.user.create({
          data: {
            laundryId,
            name,
            phone: phone || null,
            email: emailFor(email),
            role: "cashier",
            emailVerified: true, // owner yang menjamin; kasir bisa langsung masuk
          },
        });
        await tx.account.create({
          data: {
            userId: cashier.id,
            accountId: String(cashier.id),
            providerId: "credential",
            password: hash,
          },
        });
        await log(tx, laundryId, user.id, "staff.created", cashier.id);
      });
    } catch (error) {
      return explain(error, limit);
    }
    revalidatePath("/app/staff", "layout");
    return { ok: true };
  });
}

export async function updateCashier(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { user, laundryId } = await requireTenant("owner");
    const cashierId = idSchema.safeParse(id);
    if (!cashierId.success) return NOT_FOUND;
    const parsed = cashierEditSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { name, phone, email } = parsed.data;
    const where = { id: cashierId.data, laundryId, role: "cashier" } as const;
    const before = await prisma.user.findFirst({ where });
    if (!before) return NOT_FOUND;
    const keepsPlaceholder = !email && before.email.endsWith(NO_EMAIL_DOMAIN);
    try {
      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where,
          data: {
            name,
            phone: phone || null,
            email: keepsPlaceholder ? before.email : emailFor(email),
          },
        });
        await log(tx, laundryId, user.id, "staff.updated", before.id);
      });
    } catch (error) {
      return explain(error, null);
    }
    revalidatePath("/app/staff", "layout");
    return { ok: true };
  });
}

/** Kasir tidak dihapus karena order dan pembayarannya tetap mencatat namanya. */
export async function setCashierActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    const next = isActive === true;
    // Mengeluarkan kasir harus tetap bisa saat langganan habis.
    const { db, user, laundryId } = await (next
      ? requireTenant("owner")
      : requireTenantRead("owner"));
    const cashierId = idSchema.safeParse(id);
    if (!cashierId.success) return NOT_FOUND;
    const limit = cashierLimit(await currentSubscription(db));
    let found = false;
    try {
      await prisma.$transaction(async (tx) => {
        const where = {
          id: cashierId.data,
          laundryId,
          role: "cashier",
        } as const;
        const cashier = await tx.user.findFirst({ where });
        if (!cashier) return;
        found = true;
        if (cashier.isActive === next) return;
        if (next) await assertCapacity(tx, laundryId, limit);
        await tx.user.update({ where, data: { isActive: next } });
        if (!next)
          await tx.session.deleteMany({ where: { userId: cashier.id } });
        await log(
          tx,
          laundryId,
          user.id,
          next ? "staff.activated" : "staff.deactivated",
          cashier.id,
        );
      });
    } catch (error) {
      return explain(error, limit);
    }
    if (!found) return NOT_FOUND;
    revalidatePath("/app/staff", "layout");
    return { ok: true };
  });
}

/** Password baru dari owner; semua perangkat kasir itu harus masuk lagi. */
export async function resetCashierPassword(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { user, laundryId } = await requireTenantRead("owner");
    const cashierId = idSchema.safeParse(id);
    if (!cashierId.success) return NOT_FOUND;
    const parsed = newPasswordSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const cashier = await prisma.user.findFirst({
      where: { id: cashierId.data, laundryId, role: "cashier" },
    });
    if (!cashier) return NOT_FOUND;
    const hash = await (
      await auth.$context
    ).password.hash(parsed.data.password);
    await prisma.$transaction(async (tx) => {
      await tx.account.updateMany({
        where: { userId: cashier.id, providerId: "credential" },
        data: { password: hash },
      });
      await tx.session.deleteMany({ where: { userId: cashier.id } });
      await log(tx, laundryId, user.id, "staff.password_reset", cashier.id);
    });
    return { ok: true };
  });
}
