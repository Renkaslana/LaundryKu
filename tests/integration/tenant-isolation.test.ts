import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { TenantScopeError } from "@/server/tenant-scope";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;

let a: Fixture;
let b: Fixture;
let db: ReturnType<typeof tenantDb>;

beforeEach(async () => {
  await resetDb();
  const plan = await prisma.plan.create({
    data: { code: "pro", name: "Pro", priceMonthly: 100000, features: {} },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  db = tenantDb(a.laundry.id);
});

afterAll(() => prisma.$disconnect());

const orderInput = (f: Fixture, over: object = {}) => ({
  customerId: f.customer.id,
  createdById: f.owner.id,
  code: "LD-2612-0002",
  publicToken: "tokenbaru001",
  subtotal: 7000,
  total: 7000,
  estimatedDoneAt: new Date(),
  ...over,
});

describe("baca", () => {
  it("findMany/count/aggregate/groupBy hanya melihat laundry sendiri", async () => {
    expect((await db.order.findMany()).map((o) => o.id)).toEqual([a.order.id]);
    expect(await db.orderItem.count()).toBe(1);
    const sum = await db.order.aggregate({ _sum: { total: true } });
    expect(sum._sum.total?.toNumber()).toBe(24500);
    const groups = await db.customer.groupBy({
      by: ["laundryId"],
      _count: true,
    });
    expect(groups).toEqual([{ laundryId: a.laundry.id, _count: 1 }]);
  });

  it("data laundry B tidak ditemukan walau id-nya diketahui", async () => {
    const where = { id: b.order.id };
    expect(await db.order.findUnique({ where })).toBeNull();
    expect(await db.order.findFirst({ where })).toBeNull();
    await expect(db.order.findUniqueOrThrow({ where })).rejects.toThrow();
  });

  it("filter tidak bisa diperluas lewat laundryId, OR, atau AND", async () => {
    const other = { laundryId: b.laundry.id };
    expect(await db.order.findMany({ where: other })).toEqual([]);
    expect(await db.order.findMany({ where: { AND: [other] } })).toEqual([]);
    const or = await db.order.findMany({
      where: { OR: [other, { id: { gt: 0 } }] },
    });
    expect(or.map((o) => o.id)).toEqual([a.order.id]);
  });

  it("include di dalam tenant tetap berfungsi", async () => {
    const order = await db.order.findUniqueOrThrow({
      where: { id: a.order.id },
      include: { customer: true, items: { include: { service: true } } },
    });
    expect(order.customer.id).toBe(a.customer.id);
    expect(order.items[0]?.service.id).toBe(a.service.id);
  });

  it("tidak bisa menyeberang lewat plan", async () => {
    await expect(
      db.subscription.findMany({
        include: { plan: { include: { subscriptions: true } } },
      }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.subscription.findMany({
        select: { plan: { select: { _count: true } } },
      }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.subscription.findMany({
        where: {
          plan: { subscriptions: { some: { laundryId: b.laundry.id } } },
        },
      }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.plan.findMany({ include: { subscriptions: true } }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      (async () =>
        db.subscription
          .findUnique({ where: { id: a.subscription.id } })
          .plan()
          .subscriptions())(),
    ).rejects.toThrow(TenantScopeError);

    const [sub] = await db.subscription.findMany({
      include: { plan: { select: { name: true } } },
    });
    expect(sub?.plan).toEqual({ name: "Pro" });
  });

  it("hash password, sesi, dan SQL mentah tidak tersedia", async () => {
    await expect(
      db.user.findMany({ include: { accounts: true } }),
    ).rejects.toThrow(TenantScopeError);
    await expect(db.session.findMany()).rejects.toThrow(TenantScopeError);
    await expect(db.$queryRaw`SELECT 1`).rejects.toThrow(TenantScopeError);
    await expect(db.$executeRawUnsafe("SELECT 1")).rejects.toThrow(
      TenantScopeError,
    );
  });

  it("laundry hanya bisa membaca dan mengubah dirinya sendiri", async () => {
    expect((await db.laundry.findMany()).map((l) => l.id)).toEqual([
      a.laundry.id,
    ]);
    await db.laundry.update({
      where: { id: a.laundry.id },
      data: { name: "Baru" },
    });
    await expect(
      db.laundry.update({
        where: { id: b.laundry.id },
        data: { name: "Diretas" },
      }),
    ).rejects.toThrow();
    await expect(db.laundry.deleteMany()).rejects.toThrow(TenantScopeError);
  });
});

describe("tulis", () => {
  it("create, createMany, dan nested create mengisi laundryId otomatis", async () => {
    const customer = await db.customer.create({
      data: { name: "Budi", phone: "6281" },
    });
    expect(customer.laundryId).toBe(a.laundry.id);
    await db.customer.createMany({ data: [{ name: "Cici", phone: "6282" }] });
    expect(await db.customer.count()).toBe(3);

    const order = await db.order.create({
      data: {
        ...orderInput(a),
        items: {
          create: [
            {
              serviceId: a.service.id,
              serviceName: "x",
              unit: "kg",
              qty: 1,
              price: 7000,
              subtotal: 7000,
            },
          ],
        },
        statusLogs: {
          create: { toStatus: "received", changedById: a.owner.id },
        },
      },
      include: { items: true, statusLogs: true },
    });
    expect(order.items[0]?.laundryId).toBe(a.laundry.id);
    expect(order.statusLogs[0]?.laundryId).toBe(a.laundry.id);
  });

  it("menolak laundryId milik laundry lain di data", async () => {
    const laundryId = b.laundry.id;
    await expect(
      db.customer.create({ data: { name: "X", phone: "1", laundryId } }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.customer.updateMany({ data: { laundryId } }),
    ).rejects.toThrow(TenantScopeError);
  });

  it("database menolak order yang menunjuk pelanggan, kasir, atau layanan laundry lain", async () => {
    for (const over of [
      { customerId: b.customer.id },
      { createdById: b.owner.id },
    ]) {
      await expect(
        db.order.create({ data: orderInput(a, over) }),
      ).rejects.toMatchObject({ code: "P2003" });
    }
    await expect(
      db.orderItem.create({
        data: {
          orderId: a.order.id,
          serviceId: b.service.id,
          serviceName: "x",
          unit: "kg",
          qty: 1,
          price: 1,
          subtotal: 1,
        },
      }),
    ).rejects.toMatchObject({ code: "P2003" });
  });

  it("update/delete/upsert tidak menyentuh data laundry B", async () => {
    const where = { id: b.customer.id };
    const data = { name: "Diretas" };
    await expect(db.customer.update({ where, data })).rejects.toMatchObject({
      code: "P2025",
    });
    await expect(db.customer.delete({ where })).rejects.toMatchObject({
      code: "P2025",
    });
    expect((await db.customer.updateMany({ where, data })).count).toBe(0);
    expect((await db.customer.deleteMany({ where })).count).toBe(0);
    await db.customer.upsert({
      where: {
        laundryId_phone: { laundryId: b.laundry.id, phone: b.customer.phone },
      },
      update: data,
      create: { name: "Baru", phone: "6289" },
    });
    expect(await prisma.customer.findUnique({ where })).toMatchObject({
      name: "Rina b",
    });
    expect(
      (await prisma.customer.findFirst({ where: { phone: "6289" } }))
        ?.laundryId,
    ).toBe(a.laundry.id);
  });

  it("nested connect/update tidak bisa menarik atau mengubah data laundry lain", async () => {
    const where = { id: a.order.id };
    const itemB = b.order.items[0]!.id;
    await expect(
      db.order.update({ where, data: { items: { connect: { id: itemB } } } }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.order.update({
        where,
        data: { customer: { connect: { id: b.customer.id } } },
      }),
    ).rejects.toThrow(TenantScopeError);
    await expect(
      db.subscription.update({
        where: { id: a.subscription.id },
        data: { plan: { update: { priceMonthly: 0 } } },
      }),
    ).rejects.toThrow(TenantScopeError);
    expect(
      (await prisma.orderItem.findUnique({ where: { id: itemB } }))?.laundryId,
    ).toBe(b.laundry.id);
  });

  it("tetap terisolasi di dalam transaksi", async () => {
    await db.$transaction(async (tx) => {
      expect(await tx.order.count()).toBe(1);
      expect(
        await tx.order.findUnique({ where: { id: b.order.id } }),
      ).toBeNull();
      await expect(tx.$queryRaw`SELECT 1`).rejects.toThrow(TenantScopeError);
    });
    const [orders] = await db.$transaction([db.order.findMany()]);
    expect(orders.map((o) => o.id)).toEqual([a.order.id]);
  });
});

describe("pengaman tambahan", () => {
  it("waktu tersimpan tepat walau zona waktu server database bukan UTC", async () => {
    // global-setup memasang zona WIB di database test.
    const now = new Date("2026-12-26T00:20:00.000Z");
    const { id } = await prisma.verification.create({
      data: { identifier: "tz", value: "x", expiresAt: now },
    });
    const [row] = await prisma.$queryRaw<{ epoch: number }[]>`
      SELECT extract(epoch FROM expires_at)::float8 AS epoch FROM verifications WHERE id = ${id}`;
    expect(row!.epoch * 1000).toBe(now.getTime());
    const zone = await prisma.$queryRaw<{ value: string }[]>`
      SELECT setting AS value FROM pg_settings WHERE name = 'TimeZone'`;
    expect(zone[0]!.value).toBe("UTC");
  });

  it("tenantDb menolak laundryId kosong atau bukan bigint", () => {
    for (const bad of [undefined, null, 0n, 1, "1"]) {
      expect(() => tenantDb(bad as unknown as bigint)).toThrow(TypeError);
    }
  });

  it("insert lewat client mentah tanpa laundryId gagal, bukan salah tenant", async () => {
    await expect(
      prisma.customer.create({ data: { name: "X", phone: "1" } }),
    ).rejects.toThrow();
  });

  it("super_admin tidak boleh punya laundry, role lain wajib punya", async () => {
    const base = { name: "X", email: "x@example.test" };
    await expect(
      db.user.create({ data: { ...base, role: "super_admin" } }),
    ).rejects.toThrow();
    await expect(
      prisma.user.create({ data: { ...base, role: "cashier" } }),
    ).rejects.toThrow();
  });
});
