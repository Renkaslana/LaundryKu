import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { addCredential, signIn, signOut } from "./session";
import { GET as downloadPdf } from "@/app/app/orders/[id]/receipt/pdf/route";
import { cancelOrder, createOrder, updateOrder } from "@/server/actions/orders";
import { deletePayment, recordPayment } from "@/server/actions/payments";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { getPublicOrder } from "@/server/public-order";
import { receivableSummary } from "@/server/queries";
import { getReceipt } from "@/server/receipt";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;
let id: string; // order milik laundry A, total 24.500
const cashierEmail = "dimas@example.test";

beforeEach(async () => {
  signOut();
  await resetDb();
  const plan = await prisma.plan.create({
    data: { code: "pro", name: "Pro", priceMonthly: 100000, features: {} },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  id = String(a.order.id);
  const cashier = await prisma.user.create({
    data: {
      laundryId: a.laundry.id,
      name: "Dimas",
      email: cashierEmail,
      role: "cashier",
    },
  });
  await addCredential(a.owner.id);
  await addCredential(cashier.id);
  await signIn(cashierEmail);
});

afterAll(() => prisma.$disconnect());

const pay = (amount: string, over: object = {}) =>
  recordPayment(id, { amount, method: "cash", cashReceived: "", ...over });
const reload = (orderId = a.order.id) =>
  prisma.order.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: { orderBy: { id: "asc" } } },
  });

describe("catat pembayaran", () => {
  it("DP lalu pelunasan menjadi lunas, kembalian tunai benar", async () => {
    expect(await pay("10.000", { method: "qris", cashReceived: "1" })).toEqual({
      ok: true,
    });
    const partial = await reload();
    expect(partial.paymentStatus).toBe("partial");
    expect(partial.paidAmount.toString()).toBe("10000");
    expect(partial.payments[0]).toMatchObject({
      method: "qris",
      cashReceived: null,
      change: null,
    });

    expect(await pay("14500", { cashReceived: "20.000" })).toEqual({
      ok: true,
    });
    const paid = await reload();
    expect(paid.paymentStatus).toBe("paid");
    expect(
      [
        paid.paidAmount,
        paid.payments[1]!.cashReceived,
        paid.payments[1]!.change,
      ].map(String),
    ).toEqual(["24500", "20000", "5500"]);
    expect(await pay("1")).toMatchObject({
      ok: false,
      error: "Order ini sudah lunas",
    });
  });

  it("menolak jumlah melebihi sisa dan uang tunai kurang", async () => {
    expect(await pay("24501")).toMatchObject({
      ok: false,
      fieldErrors: { amount: ["Melebihi sisa tagihan Rp24.500"] },
    });
    expect(await pay("24500", { cashReceived: "20000" })).toMatchObject({
      ok: false,
      fieldErrors: { cashReceived: expect.any(Array) },
    });
    expect((await reload()).payments).toEqual([]);
  });

  it("klik ganda atau dua kasir bersamaan tidak membuat kelebihan bayar", async () => {
    const full = await Promise.all([1, 2, 3, 4, 5].map(() => pay("24500")));
    expect(full.filter((r) => r.ok)).toHaveLength(1);
    expect(await reload()).toMatchObject({
      paymentStatus: "paid",
      payments: [{}],
    });

    await prisma.payment.deleteMany();
    await prisma.order.update({
      where: { id: a.order.id },
      data: { paidAmount: 0, paymentStatus: "unpaid" },
    });
    const parts = await Promise.all(
      Array.from({ length: 6 }, () => pay("10000")),
    );
    expect(parts.filter((r) => r.ok)).toHaveLength(2);
    expect((await reload()).paidAmount.toString()).toBe("20000");
  });

  it("order dengan diskon 100% langsung lunas", async () => {
    const result = await createOrder({
      customerId: String(a.customer.id),
      items: [{ serviceId: String(a.service.id), qty: "1" }],
      discountType: "percent",
      discountValue: "100",
      notes: "",
    });
    expect(result.ok).toBe(true);
    expect(await reload(BigInt((result as { id: string }).id))).toMatchObject({
      paymentStatus: "paid",
    });
  });
});

describe("hapus pembayaran", () => {
  it("hanya owner; status bayar dihitung ulang dan tercatat di log", async () => {
    await pay("10000");
    await pay("14500");
    const paymentId = String((await reload()).payments[1]!.id);
    expect(await deletePayment(paymentId)).toMatchObject({
      ok: false,
      error: /izin/ as never,
    });
    await signIn(a.owner.email);
    expect(await deletePayment(paymentId)).toEqual({ ok: true });
    expect(await deletePayment(paymentId)).toMatchObject({ ok: false });
    const order = await reload();
    expect(order.paymentStatus).toBe("partial");
    expect(order.paidAmount.toString()).toBe("10000");
    expect(
      await prisma.activityLog.findMany({
        where: { action: "payment.deleted" },
      }),
    ).toMatchObject([{ changes: { amount: "14500", method: "cash" } }]);
  });
});

describe("hubungan dengan order", () => {
  const edit = (qty: string) =>
    updateOrder(id, {
      customerId: String(a.customer.id),
      items: [{ serviceId: String(a.service.id), qty }],
      discountType: "amount",
      discountValue: "",
      notes: "",
    });

  it("mengubah order menghitung ulang status bayar, tapi tidak boleh di bawah yang sudah dibayar", async () => {
    await pay("24500");
    expect(await edit("5")).toMatchObject({ ok: true });
    expect(await reload()).toMatchObject({ paymentStatus: "partial" });
    expect(await edit("3,5")).toMatchObject({ ok: true });
    expect(await reload()).toMatchObject({ paymentStatus: "paid" });
    expect(await edit("3")).toMatchObject({
      ok: false,
      error: /sudah dibayar/ as never,
    });
  });

  it("order yang sudah dibayar baru bisa dibatalkan setelah pembayarannya dihapus", async () => {
    await pay("10000");
    await signIn(a.owner.email);
    expect(await cancelOrder(id, { reason: "batal" })).toMatchObject({
      ok: false,
      error: /sudah dibayar/ as never,
    });
    await deletePayment(String((await reload()).payments[0]!.id));
    expect(await cancelOrder(id, { reason: "batal" })).toEqual({ ok: true });
    expect(await pay("10000")).toMatchObject({
      ok: false,
      error: "Order sudah dibatalkan",
    });
  });

  it("batal dan bayar bersamaan: hanya salah satu yang berhasil", async () => {
    await signIn(a.owner.email);
    const results = await Promise.all([
      pay("24500"),
      cancelOrder(id, { reason: "x" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("piutang tidak menghitung order lunas, batal, atau milik laundry lain", async () => {
    const db = tenantDb(a.laundry.id);
    expect(await receivableSummary(db)).toEqual({ count: 1, amount: 24500 });
    await pay("4500");
    expect(await receivableSummary(db)).toEqual({ count: 1, amount: 20000 });
    await pay("20000");
    expect(await receivableSummary(db)).toEqual({ count: 0, amount: 0 });
  });
});

describe("isolasi tenant", () => {
  it("pembayaran laundry lain tidak bisa dicatat atau dihapus", async () => {
    await signIn(a.owner.email);
    const other = await prisma.payment.create({
      data: {
        laundryId: b.laundry.id,
        orderId: b.order.id,
        amount: 1000,
        method: "cash",
        receivedById: b.owner.id,
      },
    });
    expect(
      await recordPayment(String(b.order.id), {
        amount: "1000",
        method: "cash",
        cashReceived: "",
      }),
    ).toMatchObject({ ok: false, error: "Order tidak ditemukan" });
    expect(await deletePayment(String(other.id))).toMatchObject({ ok: false });
    expect(await prisma.payment.count({ where: { orderId: b.order.id } })).toBe(
      1,
    );
  });

  it("nota dan PDF hanya untuk laundry sendiri", async () => {
    expect(
      await getReceipt(tenantDb(a.laundry.id), a.laundry.id, b.order.id),
    ).toBeNull();
    const pdf = (orderId: bigint) =>
      downloadPdf(new Request("http://localhost"), {
        params: Promise.resolve({ id: String(orderId) }),
      });
    expect((await pdf(b.order.id)).status).toBe(404);
    const own = await pdf(a.order.id);
    expect(own.headers.get("content-type")).toBe("application/pdf");
    expect(
      Buffer.from(await own.arrayBuffer())
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
    signOut();
    expect((await pdf(a.order.id)).status).toBe(401);
    expect(await pay("1000")).toMatchObject({
      ok: false,
      error: /Sesi/ as never,
    });
  });
});

describe("halaman status publik", () => {
  it("hanya menampilkan data yang boleh dilihat", async () => {
    await prisma.order.update({
      where: { id: a.order.id },
      data: { notes: "catatan-rahasia" },
    });
    await pay("10000");
    const order = await getPublicOrder(a.order.publicToken);
    expect(order).toMatchObject({
      customerName: "Ri***",
      total: "Rp24.500",
      paid: "Rp10.000",
      remaining: "Rp14.500",
      paymentStatus: "partial",
    });
    const json = JSON.stringify(order);
    for (const secret of [
      "Rina",
      "6281234567890",
      "catatan-rahasia",
      "Dimas",
      "Owner",
      "@example",
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it("token salah, order terhapus, dan order batal", async () => {
    for (const token of [
      "",
      "salah",
      "zzzzzzzzzzzz",
      "axxxxxxxxxx%",
      `${a.order.publicToken}x`,
    ]) {
      expect(await getPublicOrder(token)).toBeNull();
    }
    await prisma.order.update({
      where: { id: a.order.id },
      data: { status: "cancelled", cancelReason: "alasan-internal" },
    });
    const cancelled = await getPublicOrder(a.order.publicToken);
    expect(cancelled).toMatchObject({ remaining: null, timeline: [] });
    expect(JSON.stringify(cancelled)).not.toContain("alasan-internal");
    await prisma.order.update({
      where: { id: a.order.id },
      data: { deletedAt: new Date() },
    });
    expect(await getPublicOrder(a.order.publicToken)).toBeNull();
  });
});
