import { afterAll, beforeAll, expect, it } from "vitest";
import type { OrderStatus } from "@/generated/prisma/enums";
import { listCustomers } from "@/server/customers";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { receivableSummary } from "@/server/queries";
import { listReceivables } from "@/server/reports";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;

const add = (
  owner: Fixture,
  code: string,
  day: string,
  total: number,
  paid: number,
  over: { status?: OrderStatus; deletedAt?: Date } = {},
) =>
  prisma.order.create({
    data: {
      laundryId: owner.laundry.id,
      customerId: owner.customer.id,
      createdById: owner.owner.id,
      code,
      publicToken: `${owner.laundry.slug}-${code}`.padEnd(12, "x"),
      status: "picked_up",
      subtotal: total,
      total,
      paidAmount: paid,
      paymentStatus: paid === total ? "paid" : paid > 0 ? "partial" : "unpaid",
      createdAt: new Date(`${day}T10:00:00+07:00`),
      estimatedDoneAt: new Date(`${day}T18:00:00+07:00`),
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
  await add(a, "LUNAS", "2026-12-20", 30_000, 30_000);
  await add(a, "UTANG", "2026-12-10", 50_000, 0);
  await add(a, "DP", "2026-12-12", 40_000, 15_000, { status: "washing" });
  await add(a, "BATAL", "2026-12-25", 70_000, 0, { status: "cancelled" });
  await add(a, "HAPUS", "2026-12-25", 70_000, 0, { deletedAt: new Date() });
  await add(b, "MILIK-B", "2026-12-26", 900_000, 0);
});
afterAll(() => prisma.$disconnect());

it("order terakhir dan sisa tagihan tanpa order batal, terhapus, dan laundry lain", async () => {
  const db = tenantDb(a.laundry.id);
  await prisma.customer.create({
    data: { laundryId: a.laundry.id, name: "Zaki", phone: "6281200000999" },
  });
  const list = await listCustomers(db, "", 1);
  expect(list).toMatchObject({ total: 2, page: 1, pageCount: 1 });
  expect(list.rows).toEqual([
    {
      id: String(a.customer.id),
      name: "Rina a",
      phone: "6281234567890",
      waOptOut: false,
      lastOrderAt: new Date("2026-12-20T10:00:00+07:00"),
      owing: 75_000,
    },
    expect.objectContaining({ name: "Zaki", lastOrderAt: null, owing: 0 }),
  ]);
  expect((await receivableSummary(db)).amount).toBe(75_000);
});

it("pencarian nomor dan halaman di luar batas", async () => {
  const db = tenantDb(a.laundry.id);
  const found = await listCustomers(db, "0999", 9);
  expect(found.page).toBe(1);
  expect(found.rows.map((c) => c.name)).toEqual(["Zaki"]);
  expect((await listCustomers(db, "Rina b", 1)).rows).toEqual([]);
});

it("piutang per halaman urut dari yang paling lama dan sama dengan daftar ekspor", async () => {
  const db = tenantDb(a.laundry.id);
  const all = await listReceivables(db);
  expect(all.map((o) => [o.code, o.remaining, o.phone])).toEqual([
    ["UTANG", 50_000, "0812-3456-7890"],
    ["DP", 25_000, "0812-3456-7890"],
  ]);
  expect(await listReceivables(db, { skip: 1, take: 1 })).toEqual([all[1]]);
});
