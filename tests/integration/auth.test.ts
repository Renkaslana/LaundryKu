import { createHmac } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addCredential,
  fromIp,
  password,
  signIn,
  signOut,
  trySignIn,
} from "./session";
import { registerLaundry } from "@/server/actions/register";
import { auth, getSession, requireRole } from "@/server/auth";
import { adminDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { createLaundry, resetDb } from "./fixtures";

const mail = vi.hoisted(() => ({ sent: [] as { to: string; text: string }[] }));
vi.mock("@/server/email", () => ({
  sendEmail: async (email: { to: string; text: string }) =>
    void mail.sent.push(email),
}));

let owner: Awaited<ReturnType<typeof createLaundry>>["owner"];

beforeEach(async () => {
  signOut();
  mail.sent = [];
  await resetDb();
  const plan = await prisma.plan.create({
    data: { code: "pro", name: "Pro", priceMonthly: 100000, features: {} },
  });
  ({ owner } = await createLaundry("a", plan.id));
  await addCredential(owner.id);
});

afterAll(() => prisma.$disconnect());

describe("sesi & role", () => {
  it("tanpa sesi ditolak", async () => {
    expect(await getSession()).toBeNull();
    await expect(requireRole("owner")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    await expect(adminDb()).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("owner login, sesi memuat laundryId, dan tidak bisa memakai adminDb", async () => {
    await signIn(owner.email);
    expect(await requireRole("owner")).toMatchObject({
      id: owner.id,
      laundryId: owner.laundryId,
    });
    await expect(requireRole("cashier")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(adminDb()).rejects.toMatchObject({ code: "FORBIDDEN" });
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: owner.id },
    });
    expect(user.lastLoginAt).not.toBeNull();
  });

  it("super_admin bisa memakai adminDb", async () => {
    const admin = await prisma.user.create({
      data: { name: "Admin", email: "admin@example.test", role: "super_admin" },
    });
    await addCredential(admin.id);
    await signIn(admin.email);
    expect(await (await adminDb()).laundry.count()).toBe(1);
  });

  it("user yang dinonaktifkan kehilangan sesi dan tidak bisa login lagi", async () => {
    await signIn(owner.email);
    await prisma.user.update({
      where: { id: owner.id },
      data: { isActive: false },
    });
    expect(await getSession()).toBeNull();
    const res = await trySignIn(owner.email);
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "USER_INACTIVE" });
  });

  it("endpoint daftar bawaan dimatikan", async () => {
    await expect(
      auth.api.signUpEmail({
        body: { name: "X", email: "x@example.test", password },
      }),
    ).rejects.toThrow();
  });

  it("login dengan nomor WA; nomor tak dikenal dan password salah dijawab sama", async () => {
    await prisma.user.update({
      where: { id: owner.id },
      data: { phone: "6281234567890" },
    });
    await signIn("0812-3456-7890");
    expect((await getSession())?.id).toBe(owner.id);
    const wrong = await trySignIn("0812-3456-7890", "password-salah");
    const unknown = await trySignIn("0899-9999-9999");
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await unknown.json());
  });
});

describe("pendaftaran laundry", () => {
  const input = {
    laundryName: "Bersih Jaya",
    ownerName: "Sari",
    phone: "0813 1111 2222",
    email: "Sari@Example.test",
    password,
  };

  let visitor = 0;
  beforeEach(() => fromIp(`10.0.0.${++visitor}`));

  const registeredDaysAgo = (laundryId: bigint, days: number) => {
    const startsAt = new Date(Date.now() - days * 86_400_000);
    const endsAt = new Date(startsAt.getTime() + 30 * 86_400_000);
    return prisma.subscription.updateMany({
      where: { laundryId },
      data: { startsAt, endsAt, trialEndsAt: endsAt, status: "expired" },
    });
  };
  const verify = (email: string) =>
    prisma.user.update({ where: { email }, data: { emailVerified: true } });

  it("membuat laundry, owner, dan trial 30 hari; login baru bisa setelah verifikasi", async () => {
    expect(await registerLaundry(input)).toEqual({ ok: true });
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: "sari@example.test" },
      include: {
        laundry: { include: { subscriptions: { include: { plan: true } } } },
      },
    });
    expect(user).toMatchObject({
      role: "owner",
      phone: "6281311112222",
      emailVerified: false,
    });
    const [sub] = user.laundry!.subscriptions;
    expect(sub).toMatchObject({ status: "trial", plan: { code: "pro" } });
    expect(sub!.endsAt.getTime() - sub!.startsAt.getTime()).toBe(
      30 * 86_400_000,
    );

    expect((await trySignIn(user.email)).status).toBe(403);

    const token = new URL(
      /https?:\S+/.exec(mail.sent[0]!.text)![0],
    ).searchParams.get("token")!;
    // Masa coba dihitung sejak verifikasi, bukan sejak mendaftar.
    await registeredDaysAgo(user.laundryId!, 40);
    await auth.api.verifyEmail({ query: { token } });
    const trial = await prisma.subscription.findUniqueOrThrow({
      where: { id: sub!.id },
    });
    expect(trial.status).toBe("trial");
    expect(Math.abs(trial.startsAt.getTime() - Date.now())).toBeLessThan(
      60_000,
    );
    expect(trial.endsAt.getTime() - trial.startsAt.getTime()).toBe(
      30 * 86_400_000,
    );
    // Tautan yang dibuka lagi tidak memperpanjang masa coba.
    await registeredDaysAgo(user.laundryId!, 10);
    await auth.api.verifyEmail({ query: { token } });
    expect(
      (
        await prisma.subscription.findUniqueOrThrow({ where: { id: sub!.id } })
      ).startsAt.getTime(),
    ).toBeLessThan(Date.now() - 9 * 86_400_000);
    await signIn("081311112222");
    expect((await getSession())?.laundryId).toBe(user.laundryId);
  });

  it("menolak email atau nomor yang sudah dipakai tanpa membuat laundry baru", async () => {
    await registerLaundry(input);
    await verify("sari@example.test");
    const count = await prisma.laundry.count();
    expect(
      await registerLaundry({ ...input, phone: "081399998888" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: ["Email sudah terdaftar"] },
    });
    expect(
      await registerLaundry({ ...input, email: "lain@example.test" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["Nomor WhatsApp sudah terdaftar"] },
    });
    expect(await prisma.laundry.count()).toBe(count);
  });

  it("salah email: daftar ulang dengan nomor sama menggantikan yang belum diverifikasi", async () => {
    await registerLaundry({ ...input, email: "salah@example.test" });
    const old = await prisma.user.findUniqueOrThrow({
      where: { email: "salah@example.test" },
    });
    const count = await prisma.laundry.count();
    expect(await registerLaundry(input)).toEqual({ ok: true });
    expect(await prisma.laundry.count()).toBe(count);
    expect(await prisma.laundry.count({ where: { id: old.laundryId! } })).toBe(
      0,
    );
    expect(await prisma.user.count({ where: { id: old.id } })).toBe(0);
    expect(mail.sent.at(-1)!.to).toBe("sari@example.test");
    // Tautan ke email yang salah tidak bisa mengaktifkan akun yang baru.
    const token = new URL(
      /https?:\S+/.exec(mail.sent[0]!.text)![0],
    ).searchParams.get("token")!;
    await expect(auth.api.verifyEmail({ query: { token } })).rejects.toThrow();
    expect((await trySignIn("sari@example.test")).status).toBe(403);
  });

  it("email sama yang belum diverifikasi: tautan dikirim ulang, password tidak bisa ditukar", async () => {
    await registerLaundry(input);
    mail.sent = [];
    expect(
      await registerLaundry({ ...input, password: "password-orang-lain" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { email: [/belum diverifikasi/ as never] },
    });
    expect(mail.sent.map((m) => m.to)).toEqual(["sari@example.test"]);
    expect((await trySignIn("sari@example.test")).status).toBe(403);
    // Password sama = orang yang sama, jadi nomornya boleh diperbaiki.
    expect(await registerLaundry({ ...input, phone: "081377776666" })).toEqual({
      ok: true,
    });
    expect(
      await prisma.user.findUniqueOrThrow({
        where: { email: "sari@example.test" },
      }),
    ).toMatchObject({ phone: "6281377776666" });
  });

  it("laundry yang ditangguhkan admin tidak bisa diganti dengan daftar ulang", async () => {
    await registerLaundry(input);
    await prisma.laundry.updateMany({
      where: { email: "sari@example.test" },
      data: { status: "suspended" },
    });
    expect(
      await registerLaundry({ ...input, email: "lain@example.test" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: ["Nomor WhatsApp sudah terdaftar"] },
    });
  });

  it("dua pendaftaran bersamaan hanya menghasilkan satu laundry", async () => {
    const before = await prisma.laundry.count();
    const results = await Promise.all([
      registerLaundry(input),
      registerLaundry(input),
    ]);
    // Yang kedua ditolak, atau menggantikan yang pertama jika datang sesudahnya.
    expect(results.some((r) => r.ok)).toBe(true);
    expect(await prisma.laundry.count()).toBe(before + 1);
  });

  it("isian tidak valid ditolak dengan pesan per field", async () => {
    const result = await registerLaundry({
      ...input,
      phone: "123",
      password: "pendek",
    });
    expect(result).toMatchObject({ ok: false });
    expect(
      Object.keys((result as { fieldErrors: object }).fieldErrors),
    ).toEqual(["phone", "password"]);
  });
});

it("reset password mengganti password dan mencabut semua sesi", async () => {
  await signIn(owner.email);
  await auth.api.requestPasswordReset({
    body: { email: owner.email, redirectTo: "/atur-ulang-password" },
  });
  const token = /reset-password\/([^?]+)/.exec(mail.sent[0]!.text)![1]!;
  await auth.api.resetPassword({
    body: { token, newPassword: "password-baru-1" },
  });
  expect(await getSession()).toBeNull();
  expect((await trySignIn(owner.email)).status).toBe(401);
  expect((await trySignIn(owner.email, "password-baru-1")).status).toBe(200);
});

/** Kode 6 angka seperti yang ditampilkan aplikasi autentikator (RFC 6238). */
function totp(uri: string, at = Date.now()) {
  const secret = new URL(uri).searchParams.get("secret")!;
  const bits = [...secret.replace(/=+$/, "")]
    .map((c) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(c)
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const key = Buffer.from(
    bits.match(/.{8}/g)!.map((byte) => Number.parseInt(byte, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash.at(-1)! & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(
    6,
    "0",
  );
}

const cookiesOf = (res: Response) =>
  new Headers({
    cookie: res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0]!)
      .join("; "),
  });

describe("verifikasi dua langkah", () => {
  it("password saja tidak cukup; kode salah ditolak, kode cadangan sekali pakai", async () => {
    const login = await trySignIn(owner.email);
    const session = cookiesOf(login);
    const enabled = await auth.api.enableTwoFactor({
      body: { password },
      headers: session,
    });
    if (enabled.method !== "totp") throw new Error("Harus TOTP");
    // Belum aktif sebelum satu kode dibuktikan, jadi salah pindai tidak mengunci akun.
    expect((await trySignIn(owner.email)).headers.get("set-cookie")).toContain(
      "session_token",
    );
    await auth.api.verifyTOTP({
      body: { code: totp(enabled.totpURI) },
      headers: session,
    });

    const challenge = await trySignIn(owner.email);
    expect(await challenge.clone().json()).toMatchObject({
      twoFactorRedirect: true,
    });
    const half = cookiesOf(challenge);
    expect(await auth.api.getSession({ headers: half })).toBeNull();

    const wrong = await auth.api.verifyTOTP({
      body: { code: "000000" },
      headers: half,
      asResponse: true,
    });
    expect(wrong.status).toBe(401);
    const right = await auth.api.verifyTOTP({
      body: { code: totp(enabled.totpURI) },
      headers: half,
      asResponse: true,
    });
    expect(right.status).toBe(200);
    expect(
      (await auth.api.getSession({ headers: cookiesOf(right) }))?.user.email,
    ).toBe(owner.email);

    const [code] = enabled.backupCodes;
    const useBackup = async () =>
      (
        await auth.api.verifyBackupCode({
          body: { code: code! },
          headers: cookiesOf(await trySignIn(owner.email)),
          asResponse: true,
        })
      ).status;
    expect(await useBackup()).toBe(200);
    expect(await useBackup()).toBe(401);
  });

  it("secret dan kode cadangan tidak tersimpan sebagai teks asli", async () => {
    const enabled = await auth.api.enableTwoFactor({
      body: { password },
      headers: cookiesOf(await trySignIn(owner.email)),
    });
    if (enabled.method !== "totp") throw new Error("Harus TOTP");
    const row = await prisma.twoFactor.findFirstOrThrow();
    expect(row.userId).toBe(owner.id);
    expect(row.backupCodes).not.toContain(enabled.backupCodes[0]);
    expect(enabled.totpURI).not.toContain(row.secret);
  });
});
