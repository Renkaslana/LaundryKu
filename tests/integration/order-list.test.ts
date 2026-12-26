import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { OrderStatus } from "@/generated/prisma/enums";
import { NO_FILTERS, type OrderFilters } from "@/lib/order-list";
import { tenantDb } from "@/server/db";
import { getOrderDetail } from "@/server/order-detail";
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
  await add(a, "BARU", "received", 48);
  await add(a, "SIAP2", "done", -30, { doneAt: at(-2) });
  await add(a, "TELAT", "ironing", -20);
  await add(a, "SIAP1", "done", -40, { doneAt: at(-50) });
  await add(a, "DEKAT", "washing", 3);
  await add(a, "AMBIL", "picked_up", -90, { paymentStatus: "paid" });
  await add(a, "BATAL", "cancelled", -90);
  await add(a, "HAPUS", "received", 1, { deletedAt: now });
  await add(b, "MILIK-B", "received", 1);
});
afterAll(() => prisma.$disconnect());

const list = async (over: Partial<OrderFilters> = {}, page = 1) =>
  listOrders(tenantDb(a.laundry.id), { ...NO_FILTERS, ...over }, page, now);
const codes = async (over?: Partial<OrderFilters>) =>
  (await list(over)).rows.map((row) => row.code);

describe("daftar order", () => {
  it("yang terlambat di atas, lalu estimasi terdekat, lalu yang siap diambil", async () => {
    expect(await codes()).toEqual(["TELAT", "DEKAT", "BARU", "SIAP1", "SIAP2"]);
    expect(await codes({ status: "history" })).toEqual(["BATAL", "AMBIL"]);
    expect(await codes({ status: "all" })).toHaveLength(7);
    expect((await list()).counts).toEqual({
      received: 1,
      washing: 1,
      ironing: 1,
      done: 2,
      picked_up: 1,
      cancelled: 1,
    });
  });

  it("menyaring yang lewat estimasi dan pembayaran", async () => {
    expect(await codes({ late: "1" })).toEqual(["TELAT"]);
    expect(await codes({ status: "history", pay: "unpaid" })).toEqual([]);
    expect(await codes({ status: "history", pay: "paid" })).toEqual(["AMBIL"]);
  });

  it("nomor HP hanya menemukan order laundry sendiri", async () => {
    for (const q of ["0812-3456-7890", "7890", "+62 812"]) {
      const found = await codes({ q, status: "all" });
      expect(found).toHaveLength(7);
      expect(found).not.toContain("MILIK-B");
    }
    expect(await codes({ q: "milik", status: "all" })).toEqual([]);
  });

  it("halaman tidak mengulang atau melewatkan order di batas kelompok", async () => {
    for (let i = 0; i < 19; i++) await add(a, `R${i}`, "received", 10 + i);
    const first = await list();
    const second = await list({}, 2);
    expect([first.total, first.pageCount]).toEqual([24, 2]);
    expect(first.rows).toHaveLength(20);
    const all = [...first.rows, ...second.rows].map((row) => row.code);
    expect(new Set(all).size).toBe(24);
    expect(all.slice(-2)).toEqual(["SIAP1", "SIAP2"]);
    expect((await list({}, 99)).page).toBe(2);
  });

  it("detail order laundry lain tidak ditemukan", async () => {
    const other = await prisma.order.findFirstOrThrow({
      where: { laundryId: b.laundry.id },
    });
    const user = { role: "owner" as const };
    const id = String(other.id);
    expect(await getOrderDetail(tenantDb(a.laundry.id), user, id)).toBeNull();
    expect(
      await getOrderDetail(tenantDb(b.laundry.id), user, id),
    ).toMatchObject({ code: "MILIK-B", isOwner: true, canWrite: true });
    expect(
      await getOrderDetail(tenantDb(a.laundry.id), user, "bukan-id"),
    ).toBeNull();
  });
});
