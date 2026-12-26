"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { type ActionResult, registerSchema } from "@/lib/schemas";
import { auth } from "../auth";
import { prisma } from "../prisma";
import { isRateLimited } from "../rate-limit";
import { hasPrismaCode, invalid, runAction } from "../tenant";

const TRIAL_DAYS = 30;

function createSlug(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "laundry"}-${randomBytes(3).toString("hex")}`;
}

/** Buat laundry + owner + trial Pro sekaligus, lalu kirim email verifikasi (§7.1). */
export async function registerLaundry(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { laundryName, ownerName, phone, email, password } = parsed.data;

    const ip = (await headers()).get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(`register:${ip}`, 10, 60 * 60 * 1000)) {
      return { ok: false, error: "Terlalu banyak percobaan, coba lagi nanti" };
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
      select: { email: true },
    });
    const taken = (field: "email" | "phone") =>
      ({
        ok: false,
        error: "Akun sudah terdaftar, silakan masuk",
        fieldErrors: {
          [field]: [
            field === "email"
              ? "Email sudah terdaftar"
              : "Nomor WhatsApp sudah terdaftar",
          ],
        },
      }) satisfies ActionResult;
    if (existing) return taken(existing.email === email ? "email" : "phone");

    const passwordHash = await (await auth.$context).password.hash(password);
    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + TRIAL_DAYS * 86_400_000);
    try {
      await prisma.$transaction(async (tx) => {
        const laundry = await tx.laundry.create({
          data: {
            name: laundryName,
            slug: createSlug(laundryName),
            ownerName,
            phone,
            email,
          },
        });
        const user = await tx.user.create({
          data: {
            laundryId: laundry.id,
            name: ownerName,
            email,
            phone,
            role: "owner",
          },
        });
        await tx.account.create({
          data: {
            userId: user.id,
            accountId: String(user.id),
            providerId: "credential",
            password: passwordHash,
          },
        });
        const plan = await tx.plan.findUniqueOrThrow({
          where: { code: "pro" },
        });
        await tx.subscription.create({
          data: {
            laundryId: laundry.id,
            planId: plan.id,
            status: "trial",
            startsAt: now,
            endsAt: trialEndsAt,
            trialEndsAt,
          },
        });
      });
    } catch (error) {
      // Dua pendaftaran bersamaan dengan data yang sama.
      if (hasPrismaCode(error, "P2002")) return taken("email");
      throw error;
    }

    try {
      await auth.api.sendVerificationEmail({
        body: { email, callbackURL: "/masuk" },
      });
    } catch (error) {
      // Akun sudah jadi; email bisa dikirim ulang dari layar berikutnya atau saat login.
      console.error("Gagal mengirim email verifikasi", error);
    }
    return { ok: true };
  });
}
