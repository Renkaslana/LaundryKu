import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { OrderStatus } from "@/generated/prisma/enums";
import { NO_FILTERS } from "@/lib/order-list";
import { tenantDb } from "@/server/db";
import { attention, QUEUE_SIZE, workQueue } from "@/server/home";
import { listOrders } from "@/server/order-list";
import { prisma } from "@/server/prisma";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;
const now = new Date("2026-12-26T10:00:00+07:00");
const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

const add = (
  owner: Fixture,
  code: string,
  status: OrderStatus,
  estimate: number,
  over: object = {},
) =>
  prisma.order.create({
    data: {
      laundryId: owner.laundry.id,
      customerId: owner.customer.id,
      createdById: owner.owner.id,
      code,
      publicToken: `${owner.laundry.slug}-${code}`.padEnd(12, "x"),
      status,
      subtotal: 10_000,
      total: 10_000,
      estimatedDoneAt: at(estimate),
      paymentStatus: "paid",
      paidAmount: 10_000,
      ...over,
    },
  });

beforeAll(async () => {
  await resetDb();
  const plan = await prisma.plan.create({
    data: { code: "pro", name: "Pro", priceMonthly: 100000, features: {} },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
});
afterAll(() => prisma.$disconnect());

describe("beranda", () => {
  it("laundry lain tidak ikut, dan yang kosong tidak bermasalah", async () => {
    await add(b, "B-TELAT", "washing", -5, {
      total: 900_000,
      paidAmount: 0,
      paymentStatus: "unpaid",
    });
    await add(b, "B-SIAP", "done", -5, { doneAt: at(-1) });
    const db = tenantDb(a.laundry.id);
    expect(await attention(db, now)).toEqual({
      late: { count: 0, text: "" },
      waiting: { count: 0, text: "" },
      largest: null,
    });
    expect(await workQueue(db, now)).toEqual([]);
  });

  it("satu yang terlambat dijelaskan, jumlahnya sama dengan daftar Order", async () => {
    const db = tenantDb(a.laundry.id);
    const order = await add(a, "TELAT", "ironing", -20);
    await prisma.orderItem.create({
      data: {
        laundryId: a.laundry.id,
        orderId: order.id,
        serviceId: a.service.id,
        serviceName: "Kilat",
        unit: "kg",
        qty: "4",
        price: 2500,
        subtotal: 10_000,
      },
    });
    await add(a, "HAPUS", "ironing", -20, { deletedAt: now });
    await add(a, "SUDAH", "done", -30, { doneAt: at(-25) });
    const { late, waiting } = await attention(db, now);
    expect(late).toEqual({
      count: 1,
      text: "Rina a, 4 kg Kilat, sejak 25 Des, 14.00",
    });
    expect(waiting).toEqual({ count: 1, text: "Rina a" });
    const list = await listOrders(db, { ...NO_FILTERS, late: "1" }, 1, now);
    expect(list.total).toBe(late.count);
  });

  it("nama yang sama ditulis sekali, sisanya dihitung", async () => {
    const budi = await prisma.customer.create({
      data: {
        laundryId: a.laundry.id,
        name: "Budi",
        phone: "6281200000999",
      },
    });
    await add(a, "T2", "washing", -10, { customerId: budi.id });
    await add(a, "T3", "received", -9);
    await add(a, "T4", "received", -8);
    const { late } = await attention(tenantDb(a.laundry.id), now);
    expect(late).toEqual({
      count: 4,
      text: "Rina a, Budi, dan 1 order lain",
    });
  });

  it("piutang terbesar menurut sisa, bukan total", async () => {
    const db = tenantDb(a.laundry.id);
    const owe = (code: string, total: number, paid: number, over = {}) =>
      add(a, code, "received", 20, {
        total,
        paidAmount: paid,
        paymentStatus: paid ? "partial" : "unpaid",
        ...over,
      });
    await owe("P1", 50_000, 0);
    await owe("P2", 90_000, 80_000);
    await owe("P3", 999_000, 0, { status: "cancelled" });
    expect((await attention(db, now)).largest).toEqual({
      name: "Rina a",
      amount: 50_000,
    });
    await owe("P4", 95_000, 20_000);
    expect((await attention(db, now)).largest?.amount).toBe(75_000);
  });

  it("antrean: estimasi terdekat dulu dan dibatasi", async () => {
    const db = tenantDb(a.laundry.id);
    for (let i = 0; i < 4; i++) await add(a, `Q${i}`, "received", 30 - i);
    const queue = await workQueue(db, now);
    expect(queue).toHaveLength(QUEUE_SIZE);
    expect(queue.slice(0, 4).map((o) => o.code)).toEqual([
      "TELAT",
      "T2",
      "T3",
      "T4",
    ]);
    expect(queue[0]!.timing.late).toBe(true);
  });
});
