"use server";

import { revalidatePath } from "next/cache";
import { formatRupiah } from "@/lib/format";
import { type ActionResult, idSchema, renewalSchema } from "@/lib/schemas";
import { subscriptionPrice } from "@/lib/subscription";
import { notifyAdmins } from "../admin";
import { billingInfo } from "../billing";
import { deleteImage, InvalidImageError, saveImage } from "../storage";
import { invalid, requireTenantRead, runAction } from "../tenant";

/** Kirim bukti bayar langganan untuk diperiksa admin. Tetap bisa saat langganan habis. */
export async function submitRenewal(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId, user } = await requireTenantRead("owner");
    const parsed = renewalSchema.safeParse({
      planId: formData.get("planId"),
      months: formData.get("months"),
      method: formData.get("method"),
      amount: formData.get("amount"),
    });
    if (!parsed.success) return invalid(parsed.error);
    const { method } = parsed.data;
    const months = Number(parsed.data.months);
    const billing = billingInfo();
    if (method === "qris" ? !billing.qrisUrl : !billing.accountNumber) {
      return { ok: false, error: "Cara bayar ini belum tersedia" };
    }

    const planId = idSchema.safeParse(parsed.data.planId);
    const plan = planId.success
      ? await db.plan.findFirst({
          where: { id: planId.data, isActive: true },
          select: { id: true, name: true, priceMonthly: true },
        })
      : null;
    if (!plan) return { ok: false, error: "Paket tidak tersedia" };
    const amount = subscriptionPrice(Number(plan.priceMonthly), months);
    if (String(amount) !== parsed.data.amount) {
      return {
        ok: false,
        error: "Harga paket baru saja berubah. Muat ulang halaman ini.",
      };
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return { ok: false, error: "Pilih foto bukti transfer dulu" };
    }
    let proofPath: string;
    try {
      proofPath = await saveImage(file, { isPrivate: true });
    } catch (error) {
      if (!(error instanceof InvalidImageError)) throw error;
      return { ok: false, error: error.message };
    }

    let created = false;
    try {
      created = await db.$transaction(async (tx) => {
        // Update ini mengunci baris laundry, jadi klik ganda tidak membuat dua bukti.
        await tx.laundry.update({
          where: { id: laundryId },
          data: { updatedAt: new Date() },
        });
        const pending = await tx.subscriptionPayment.count({
          where: { status: "pending" },
        });
        if (pending > 0) return false;
        const subscription = await tx.subscription.findFirstOrThrow({
          orderBy: { endsAt: "desc" },
          select: { id: true },
        });
        const payment = await tx.subscriptionPayment.create({
          data: {
            subscriptionId: subscription.id,
            planId: plan.id,
            amount,
            months,
            method,
            proofPath,
          },
        });
        await tx.activityLog.create({
          data: {
            userId: user.id,
            action: "subscription.payment_submitted",
            subjectType: "subscription_payment",
            subjectId: payment.id,
            changes: { plan: plan.name, months, amount: String(amount) },
          },
        });
        return true;
      });
    } finally {
      if (!created) await deleteImage(proofPath);
    }
    if (!created) {
      return {
        ok: false,
        error: "Bukti sebelumnya masih diperiksa. Tunggu hasilnya dulu.",
      };
    }
    const { name } = await db.laundry.findUniqueOrThrow({
      where: { id: laundryId },
      select: { name: true },
    });
    await notifyAdmins(
      `Bukti bayar dari ${name}`,
      `${name} mengirim bukti bayar paket ${plan.name} ${months} bulan sebesar ${formatRupiah(amount)}.`,
      "/admin/subscription-payments",
    );
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}
