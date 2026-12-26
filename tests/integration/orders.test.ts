import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addCredential, signIn, signOut } from "./session";
import {
  cancelOrder,
  changeOrderStatus,
  createOrder,
  searchCustomers,
  updateOrder,
} from "@/server/actions/orders";
import { saveService } from "@/server/actions/services";
import { tenantDb } from "@/server/db";
import {
  createPublicToken,
  invoicePeriod,
  nextOrderCode,
  TX_OPTIONS,
} from "@/server/orders";
import { prisma } from "@/server/prisma";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;
let cashierEmail: string;

beforeEach(async () => {
  signOut();
  await resetDb();
  const plan = await prisma.plan.create({
    data: { code: "pro", name: "Pro", priceMonthly: 100000, features: {} },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  const cashier = await prisma.user.create({
    data: {
      laundryId: a.laundry.id,
      name: "Dimas",
      email: "dimas@example.test",
      role: "cashier",
    },
  });
  cashierEmail = cashier.email;
  await addCredential(a.owner.id);
  await addCredential(cashier.id);
  await signIn(cashierEmail);
});

afterAll(() => prisma.$disconnect());

const input = (over: object = {}) => ({
  customerId: String(a.customer.id),
  items: [{ serviceId: String(a.service.id), qty: "3,5" }],
  discountType: "amount",
  discountValue: "",
  notes: "luntur, pisahkan",
  ...over,
});

async function create(over: object = {}) {
  const result = await createOrder(input(over));
  if (!result.ok) throw new Error(result.error);
  return prisma.order.findUniqueOrThrow({
    where: { id: BigInt(result.id!) },
    include: { items: true, statusLogs: true },
  });
}

const reload = (id: bigint) =>
  prisma.order.findUniqueOrThrow({
    where: { id },
    include: { items: true, statusLogs: { orderBy: { id: "asc" } } },
  });

describe("buat order", () => {
  it("menghitung total, estimasi, kode, token, dan log pertama", async () => {
    const order = await create();
    expect(order).toMatchObject({
      laundryId: a.laundry.id,
      status: "received",
      paymentStatus: "unpaid",
      notes: "luntur, pisahkan",
      code: `LD-${invoicePeriod(new Date())}-0001`,
    });
    expect([order.subtotal, order.discount, order.total].map(String)).toEqual([
      "24500",
      "0",
      "24500",
    ]);
    expect(order.publicToken).toMatch(/^[2-9A-Za-z]{12}$/);
    expect(order.estimatedDoneAt.getTime() - order.createdAt.getTime()).toBe(
      72 * 3_600_000,
    );
    expect(order.items).toMatchObject([
      { serviceName: "Cuci Kering Setrika", unit: "kg" },
    ]);
    expect(order.items[0]!.qty.toString()).toBe("3.5");
    expect(order.statusLogs).toMatchObject([
      { fromStatus: null, toStatus: "received" },
    ]);
  });

  it("harga dari client diabaikan; pembulatan dan minimal order mengikuti pengaturan", async () => {
    await prisma.laundry.update({
      where: { id: a.laundry.id },
      data: { weightRounding: 0.5 },
    });
    await prisma.service.update({
      where: { id: a.service.id },
      data: { minQty: 2 },
    });
    const item = { serviceId: String(a.service.id), price: 1, subtotal: 1 };
    const rounded = await create({
      items: [{ ...item, qty: "3,3" }],
      total: 1,
    });
    expect([rounded.items[0]!.qty, rounded.total].map(String)).toEqual([
      "3.5",
      "24500",
    ]);
    const minimum = await create({ items: [{ ...item, qty: "1" }] });
    expect(minimum.total.toString()).toBe("14000");
  });

  it("menolak diskon berlebih, jumlah pecahan untuk pcs, dan layanan nonaktif", async () => {
    expect(await createOrder(input({ discountValue: "24501" }))).toMatchObject({
      ok: false,
      fieldErrors: { discountValue: ["Diskon melebihi subtotal"] },
    });
    const service = await prisma.service.create({
      data: {
        laundryId: a.laundry.id,
        name: "Bed cover",
        unit: "pcs",
        price: 25000,
        durationHours: 24,
      },
    });
    const items = (qty: string) => ({
      items: [{ serviceId: String(service.id), qty }],
    });
    expect(await createOrder(input(items("1,5")))).toMatchObject({
      ok: false,
      error: /bilangan bulat/ as never,
    });
    await prisma.service.update({
      where: { id: service.id },
      data: { isActive: false },
    });
    expect(await createOrder(input(items("1")))).toMatchObject({
      ok: false,
      error: /tidak aktif/ as never,
    });
    // Order yang ditolak tidak menghabiskan nomor nota.
    expect((await create()).code).toMatch(/-0001$/);
  });

  it("menolak pelanggan atau layanan milik laundry lain", async () => {
    expect(
      await createOrder(input({ customerId: String(b.customer.id) })),
    ).toMatchObject({ ok: false });
    expect(
      await createOrder(
        input({ items: [{ serviceId: String(b.service.id), qty: "1" }] }),
      ),
    ).toMatchObject({ ok: false });
    expect(
      await prisma.order.count({ where: { laundryId: a.laundry.id } }),
    ).toBe(1); // hanya fixture
  });
});

describe("kode nota", () => {
  it("100 order bersamaan tidak ada yang dobel atau terlewat", async () => {
    const results = await Promise.all(
      Array.from({ length: 100 }, () => createOrder(input())),
    );
    expect(results.filter((r) => !r.ok)).toEqual([]);
    const orders = await prisma.order.findMany({
      where: {
        id: { in: results.map((r) => BigInt((r as { id: string }).id)) },
      },
    });
    const numbers = orders
      .map((o) => Number(o.code.slice(-4)))
      .sort((x, y) => x - y);
    expect(numbers).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  }, 60_000);

  it("mulai lagi dari 1 tiap bulan menurut WIB dan terpisah per laundry", async () => {
    const next = (f: Fixture, iso: string) =>
      tenantDb(f.laundry.id).$transaction(
        (tx) => nextOrderCode(tx, f.laundry.id, new Date(iso)),
        TX_OPTIONS,
      );
    expect(await next(a, "2026-12-31T16:59:00Z")).toBe("LD-2612-0001");
    expect(await next(a, "2026-12-31T16:59:30Z")).toBe("LD-2612-0002");
    expect(await next(b, "2026-12-31T16:59:30Z")).toBe("LD-2612-0001");
    expect(await next(a, "2026-12-31T17:00:00Z")).toBe("LD-2701-0001"); // 00.00 WIB, 1 Januari
  });

  it("token tidak berulang", () => {
    expect(new Set(Array.from({ length: 1000 }, createPublicToken)).size).toBe(
      1000,
    );
  });
});

describe("ubah order", () => {
  it("layanan lama memakai harga snapshot, layanan baru memakai harga sekarang", async () => {
    const order = await create();
    await signIn(a.owner.email);
    await saveService(String(a.service.id), {
      name: "Nama Baru",
      unit: "kg",
      price: "9000",
      durationHours: "72",
      minQty: "0",
    });
    const extra = await prisma.service.create({
      data: {
        laundryId: a.laundry.id,
        name: "Bed cover",
        unit: "pcs",
        price: 25000,
        durationHours: 96,
      },
    });
    const items = [
      { serviceId: String(a.service.id), qty: "4" },
      { serviceId: String(extra.id), qty: "1" },
    ];
    expect(
      await updateOrder(
        String(order.id),
        input({ items, discountValue: "3.000" }),
      ),
    ).toMatchObject({ ok: true });
    const after = await reload(order.id);
    expect(after.total.toString()).toBe("50000"); // 4 x 7.000 + 25.000 - 3.000
    expect(after.items.map((i) => i.serviceName).sort()).toEqual([
      "Bed cover",
      "Cuci Kering Setrika",
    ]);
    expect(after.code).toBe(order.code);
    expect(after.estimatedDoneAt.getTime() - after.createdAt.getTime()).toBe(
      96 * 3_600_000,
    );
    expect(
      await prisma.activityLog.findFirst({
        where: { action: "order.updated" },
      }),
    ).toMatchObject({
      changes: { total: { from: "24500", to: "50000" } },
    });
  });

  it("ditolak setelah selesai", async () => {
    const order = await create();
    await changeOrderStatus([String(order.id)], "washing");
    await changeOrderStatus([String(order.id)], "done");
    expect(await updateOrder(String(order.id), input())).toMatchObject({
      ok: false,
      error: /selesai/ as never,
    });
  });
});

describe("status", () => {
  it("alur lengkap sampai diambil tercatat di log", async () => {
    const { id } = await create();
    for (const to of ["washing", "ironing", "done", "picked_up"] as const) {
      expect(await changeOrderStatus([String(id)], to)).toEqual({ ok: true });
    }
    const order = await reload(id);
    expect(order.status).toBe("picked_up");
    expect(order.doneAt).not.toBeNull();
    expect(order.pickedUpAt).not.toBeNull();
    expect(order.statusLogs.map((l) => [l.fromStatus, l.toStatus])).toEqual([
      [null, "received"],
      ["received", "washing"],
      ["washing", "ironing"],
      ["ironing", "done"],
      ["done", "picked_up"],
    ]);
  });

  it("kasir tidak bisa melompat atau mundur; owner bisa mengoreksi", async () => {
    const { id } = await create();
    expect(await changeOrderStatus([String(id)], "done")).toMatchObject({
      ok: false,
    });
    expect(await changeOrderStatus([String(id)], "cancelled")).toMatchObject({
      ok: false,
    });
    await signIn(a.owner.email);
    expect(await changeOrderStatus([String(id)], "done")).toEqual({ ok: true });
    expect(await changeOrderStatus([String(id)], "washing")).toEqual({
      ok: true,
    });
    expect((await reload(id)).doneAt).toBeNull();
  });

  it("aksi massal: semua berubah, atau tidak sama sekali", async () => {
    const [x, y, z] = [await create(), await create(), await create()];
    const ids = [x, y].map((o) => String(o.id));
    expect(await changeOrderStatus(ids, "washing")).toEqual({ ok: true });
    expect(
      await changeOrderStatus([...ids, String(z.id)], "done"),
    ).toMatchObject({
      ok: false,
      error: expect.stringContaining(z.code),
    });
    expect((await reload(x.id)).status).toBe("washing");
    expect(await changeOrderStatus([...ids, ...ids], "done")).toEqual({
      ok: true,
    });
    expect((await reload(y.id)).statusLogs).toHaveLength(3);
  });

  it("dua kasir menekan tombol bersamaan hanya mencatat satu perubahan", async () => {
    const { id } = await create();
    const results = await Promise.all(
      [1, 2, 3].map(() => changeOrderStatus([String(id)], "washing")),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect((await reload(id)).statusLogs).toHaveLength(2);
  });
});

describe("batal", () => {
  it("hanya owner, wajib alasan, dan tidak bisa diaktifkan lagi", async () => {
    const id = String((await create()).id);
    expect(await cancelOrder(id, { reason: "salah input" })).toMatchObject({
      ok: false,
      error: /izin/ as never,
    });
    await signIn(a.owner.email);
    expect(await cancelOrder(id, { reason: "  " })).toMatchObject({
      ok: false,
      fieldErrors: {},
    });
    expect(await cancelOrder(id, { reason: "salah input" })).toEqual({
      ok: true,
    });
    expect(await reload(BigInt(id))).toMatchObject({
      status: "cancelled",
      cancelReason: "salah input",
    });
    expect(
      await prisma.activityLog.count({ where: { action: "order.cancelled" } }),
    ).toBe(1);
    expect(await cancelOrder(id, { reason: "lagi" })).toMatchObject({
      ok: false,
    });
    expect(await changeOrderStatus([id], "received")).toMatchObject({
      ok: false,
    });
    expect(await updateOrder(id, input())).toMatchObject({ ok: false });
  });
});

it("order laundry lain tidak bisa diubah, dibatalkan, atau dicampur di aksi massal", async () => {
  await signIn(a.owner.email);
  const own = await create();
  const other = String(b.order.id);
  for (const result of [
    await updateOrder(other, input()),
    await changeOrderStatus([other], "washing"),
    await changeOrderStatus([String(own.id), other], "washing"),
    await cancelOrder(other, { reason: "x" }),
  ]) {
    expect(result).toEqual({ ok: false, error: "Order tidak ditemukan" });
  }
  expect(await reload(b.order.id)).toMatchObject({
    status: "received",
    statusLogs: [],
  });
  expect((await reload(own.id)).status).toBe("received");
});

it("tanpa login ditolak; pencarian pelanggan hanya dari laundry sendiri", async () => {
  expect(await searchCustomers("0812-3456")).toEqual([
    { id: String(a.customer.id), name: "Rina a", phone: "0812-3456-7890" },
  ]);
  signOut();
  expect(await createOrder(input())).toMatchObject({
    ok: false,
    error: /Sesi/ as never,
  });
  await expect(searchCustomers("rina")).rejects.toMatchObject({
    code: "UNAUTHENTICATED",
  });
});
