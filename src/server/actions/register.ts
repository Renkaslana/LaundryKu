"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { type ActionResult, registerSchema } from "@/lib/schemas";
import type { Prisma } from "@/generated/prisma/client";
import { auth } from "../auth";
import { prisma } from "../prisma";
import { isRateLimited } from "../rate-limit";
import { hasPrismaCode, invalid, runAction } from "../tenant";
import { trialPeriod } from "../trial";

class NoLongerPending extends Error {}

/** Terdaftar tetapi emailnya belum pernah diverifikasi, jadi belum pernah dipakai masuk. */
const isPending = (user: {
  role: string;
  emailVerified: boolean;
  laundry: { status: string; deletedAt: Date | null } | null;
}) =>
  user.role === "owner" &&
  !user.emailVerified &&
  user.laundry?.status === "active" &&
  !user.laundry.deletedAt;

/** Hapus pendaftaran yang belum diverifikasi. Laundry-nya pasti kosong; jika tidak, FK menolak. */
async function discardPending(
  tx: Prisma.TransactionClient,
  user: { id: bigint; laundryId: bigint | null },
) {
  const { count } = await tx.user.deleteMany({
    where: { id: user.id, role: "owner", emailVerified: false },
  });
  // Baru saja diverifikasi, atau sudah diganti pendaftaran lain.
  if (count === 0 || user.laundryId === null) throw new NoLongerPending();
  const { laundryId } = user;
  await tx.notification.deleteMany({ where: { laundryId } });
  await tx.subscription.deleteMany({ where: { laundryId } });
  await tx.laundry.delete({ where: { id: laundryId } });
}

async function sendVerification(email: string) {
  try {
    await auth.api.sendVerificationEmail({
      body: { email, callbackURL: "/masuk" },
    });
  } catch (error) {
    // Akun sudah jadi; email bisa dikirim ulang dari layar berikutnya atau saat login.
    console.error("Gagal mengirim email verifikasi", error);
  }
}

function createSlug(name: string) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base || "laundry"}-${randomBytes(3).toString("hex")}`;
}

/**
 * Buat laundry + owner + trial Pro sekaligus, lalu kirim email verifikasi (§7.1). Pendaftaran yang
 * belum diverifikasi tidak mengunci nomor dan email: daftar lagi menggantikannya, supaya salah
 * ketik email tidak membuat orang buntu.
 */
export async function registerLaundry(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { laundryName, ownerName, phone, email, password } = parsed.data;

    const ip = (await headers()).get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(`register:${ip}`, 10, 60 * 60 * 1000)) {
      return { ok: false, error: "Terlalu banyak percobaan, coba lagi nanti" };
    }

    const matches = await prisma.user.findMany({
      where: { OR: [{ email }, { phone }] },
      select: {
        id: true,
        laundryId: true,
        email: true,
        emailVerified: true,
        role: true,
        laundry: { select: { status: true, deletedAt: true } },
        accounts: {
          where: { providerId: "credential" },
          select: { password: true },
        },
      },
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
    const sameEmail = matches.find((user) => user.email === email);
    const field = sameEmail ? "email" : "phone";
    const used = matches.filter((user) => !isPending(user));
    if (used.length > 0) {
      return taken(used.some((u) => u.email === email) ? "email" : "phone");
    }

    const { password: hasher } = await auth.$context;
    // Email yang sama hanya diganti jika password-nya cocok. Kalau tidak, orang lain bisa menukar
    // password sebelum pemilik email membuka tautannya.
    const oldHash = sameEmail?.accounts[0]?.password;
    if (
      sameEmail &&
      !(oldHash && (await hasher.verify({ hash: oldHash, password })))
    ) {
      await sendVerification(email);
      return {
        ok: false,
        error: "Email ini belum diverifikasi",
        fieldErrors: {
          email: [
            "Email ini sudah didaftarkan, tetapi belum diverifikasi. Tautannya kami kirim ulang, silakan cek email Anda. Password-nya tetap yang pertama dibuat.",
          ],
        },
      };
    }

    const passwordHash = await hasher.hash(password);
    try {
      await prisma.$transaction(async (tx) => {
        for (const user of matches) await discardPending(tx, user);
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
            ...trialPeriod(), // dihitung ulang saat email diverifikasi
          },
        });
      });
    } catch (error) {
      // Dua pendaftaran bersamaan dengan data yang sama.
      if (hasPrismaCode(error, "P2002")) return taken("email");
      if (error instanceof NoLongerPending || hasPrismaCode(error, "P2003")) {
        return taken(field);
      }
      throw error;
    }

    await sendVerification(email);
    return { ok: true };
  });
}
