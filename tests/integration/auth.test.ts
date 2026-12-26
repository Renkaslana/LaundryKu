import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { addCredential, password, signIn, signOut, trySignIn } from "./session";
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
    await auth.api.verifyEmail({ query: { token } });
    await signIn("081311112222");
    expect((await getSession())?.laundryId).toBe(user.laundryId);
  });

  it("menolak email atau nomor yang sudah dipakai tanpa membuat laundry baru", async () => {
    await registerLaundry(input);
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

  it("dua pendaftaran bersamaan hanya menghasilkan satu laundry", async () => {
    const before = await prisma.laundry.count();
    const results = await Promise.all([
      registerLaundry(input),
      registerLaundry(input),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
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
