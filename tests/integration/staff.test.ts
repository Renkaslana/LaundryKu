import { afterAll, beforeEach, describe, expect, it } from "vitest";
// Harus diimpor lebih dulu daripada kode server: memasang tiruan next/headers.
import { addCredential, password, signIn, signOut, trySignIn } from "./session";
import {
  createCashier,
  resetCashierPassword,
  setCashierActive,
  updateCashier,
} from "@/server/actions/staff";
import { getSession } from "@/server/auth";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { getCashier, listCashiers, visibleEmail } from "@/server/staff";
import { createLaundry, resetDb } from "./fixtures";

type Laundry = Awaited<ReturnType<typeof createLaundry>>;
let a: Laundry;
let b: Laundry;

const input = {
  name: "Dimas",
  phone: "0813-1111-2222",
  email: "",
  password: "kasir-rahasia-1",
};
const byName = (name: string) =>
  prisma.user.findFirstOrThrow({ where: { name } });

beforeEach(async () => {
  signOut();
  await resetDb();
  const plan = await prisma.plan.create({
    data: {
      code: "basic",
      name: "Basic",
      priceMonthly: 50000,
      maxCashiers: 2,
      features: {},
    },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  await addCredential(a.owner.id);
  await addCredential(b.owner.id);
  await signIn(a.owner.email);
});

afterAll(() => prisma.$disconnect());

describe("akun kasir", () => {
  it("dibuat owner, langsung bisa masuk dengan nomor WA, dan tercatat", async () => {
    expect(await createCashier(input)).toEqual({ ok: true });
    const cashier = await byName("Dimas");
    expect(cashier).toMatchObject({
      role: "cashier",
      laundryId: a.laundry.id,
      phone: "6281311112222",
    });
    expect(visibleEmail(cashier.email)).toBe("");
    expect(
      await prisma.activityLog.findFirst({
        where: { action: "staff.created" },
      }),
    ).toMatchObject({ userId: a.owner.id, subjectId: cashier.id });
    expect((await trySignIn(input.phone, input.password)).status).toBe(200);
  });

  it("role dan laundry dari client diabaikan", async () => {
    await createCashier({
      ...input,
      role: "owner",
      laundryId: String(b.laundry.id),
    });
    expect(await byName("Dimas")).toMatchObject({
      role: "cashier",
      laundryId: a.laundry.id,
    });
  });

  it("nomor yang sudah dipakai ditolak tanpa menyisakan akun setengah jadi", async () => {
    await createCashier(input);
    expect(await createCashier({ ...input, name: "Lain" })).toMatchObject({
      ok: false,
      error: expect.stringContaining("sudah dipakai"),
    });
    expect(await prisma.user.count({ where: { name: "Lain" } })).toBe(0);
  });

  it("kasir tidak bisa mengelola kasir", async () => {
    await createCashier(input);
    const { id } = await byName("Dimas");
    await prisma.account.deleteMany({ where: { userId: id } });
    await addCredential(id);
    await signIn(input.phone);
    const denied = { ok: false, error: expect.stringContaining("izin") };
    expect(await createCashier({ ...input, phone: "081399998888" })).toEqual(
      denied,
    );
    expect(await setCashierActive(String(id), false)).toEqual(denied);
    expect(await resetCashierPassword(String(id), { password })).toEqual(
      denied,
    );
    expect(await updateCashier(String(id), input)).toEqual(denied);
  });

  it("dinonaktifkan: sesi hilang dan tidak bisa masuk; bisa diaktifkan lagi", async () => {
    await createCashier(input);
    const id = String((await byName("Dimas")).id);
    await trySignIn(input.phone, input.password);
    expect(await setCashierActive(id, false)).toEqual({ ok: true });
    expect(await prisma.session.count({ where: { userId: BigInt(id) } })).toBe(
      0,
    );
    expect((await trySignIn(input.phone, input.password)).status).toBe(403);
    expect(await setCashierActive(id, true)).toEqual({ ok: true });
    expect((await trySignIn(input.phone, input.password)).status).toBe(200);
  });

  it("password baru mengganti yang lama dan mengeluarkan semua perangkat", async () => {
    await createCashier(input);
    const id = (await byName("Dimas")).id;
    await trySignIn(input.phone, input.password);
    expect(
      await resetCashierPassword(String(id), { password: "password-baru-9" }),
    ).toEqual({ ok: true });
    expect(await prisma.session.count({ where: { userId: id } })).toBe(0);
    expect((await trySignIn(input.phone, input.password)).status).toBe(401);
    expect((await trySignIn(input.phone, "password-baru-9")).status).toBe(200);
  });

  it("ubah data mempertahankan alamat pengganti email", async () => {
    await createCashier(input);
    const before = await byName("Dimas");
    expect(
      await updateCashier(String(before.id), {
        name: "Dimas P",
        phone: "081322223333",
        email: "",
      }),
    ).toEqual({ ok: true });
    expect(await byName("Dimas P")).toMatchObject({
      email: before.email,
      phone: "6281322223333",
    });
  });
});

describe("batas paket", () => {
  const activate = () =>
    prisma.subscription.updateMany({ data: { status: "active" } });
  const add = (n: number) =>
    createCashier({ ...input, name: `K${n}`, phone: `08130000000${n}` });

  it("Basic dua kasir aktif, juga saat ditambah bersamaan", async () => {
    await activate();
    const results = await Promise.all([1, 2, 3, 4].map(add));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    expect(results.find((r) => !r.ok)).toMatchObject({
      error: expect.stringContaining("2 kasir aktif"),
    });
  });

  it("menonaktifkan membuka tempat, mengaktifkan lagi ikut dibatasi", async () => {
    await activate();
    await add(1);
    await add(2);
    const first = String((await byName("K1")).id);
    await setCashierActive(first, false);
    expect(await add(3)).toEqual({ ok: true });
    expect(await setCashierActive(first, true)).toMatchObject({ ok: false });
    expect(
      (await prisma.user.findFirst({ where: { name: "K1" } }))?.isActive,
    ).toBe(false);
  });

  it("masa coba tidak dibatasi", async () => {
    for (const n of [1, 2, 3]) expect(await add(n)).toEqual({ ok: true });
  });
});

describe("isolasi", () => {
  it("owner B tidak bisa melihat atau mengubah kasir A, dan owner bukan kasir", async () => {
    await createCashier(input);
    const { id } = await byName("Dimas");
    await signIn(b.owner.email);
    expect((await getSession())?.laundryId).toBe(b.laundry.id);
    const db = tenantDb(b.laundry.id);
    expect(await listCashiers(db)).toEqual([]);
    expect(await getCashier(db, id)).toBeNull();
    const missing = { ok: false, error: "Kasir tidak ditemukan" };
    for (const target of [String(id), String(a.owner.id), String(b.owner.id)]) {
      expect(await setCashierActive(target, false)).toEqual(missing);
      expect(await resetCashierPassword(target, { password })).toEqual(missing);
      expect(
        await updateCashier(target, {
          name: "X",
          phone: "081300001111",
          email: "",
        }),
      ).toEqual(missing);
    }
    signOut();
    expect((await trySignIn(input.phone, input.password)).status).toBe(200);
  });
});
