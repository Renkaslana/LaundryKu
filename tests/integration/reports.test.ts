import ExcelJS from "exceljs";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// Harus diimpor lebih dulu daripada kode server: memasang tiruan next/headers.
import { addCredential, signIn, signOut } from "./session";
import { GET } from "@/app/app/reports/export/route";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import {
  dashboard,
  listPayments,
  openOrderCounts,
  ordersToday,
  parseReportFilter,
  paymentRecap,
} from "@/server/reports";
import { cashierActivity } from "@/server/staff";
import { createLaundry, resetDb } from "./fixtures";

// Sabtu 26 Des 2026, 10.00 WIB
const now = new Date("2026-12-26T03:00:00Z");
type Laundry = Awaited<ReturnType<typeof createLaundry>>;
let a: Laundry;
let b: Laundry;
let cashier: { id: bigint; email: string };

const pay = (
  l: Laundry,
  amount: number,
  paidAt: string,
  method: "cash" | "qris" | "transfer" = "cash",
  receivedById = l.owner.id,
  orderId = l.order.id,
) =>
  prisma.payment.create({
    data: {
      laundryId: l.laundry.id,
      orderId,
      amount,
      method,
      receivedById,
      paidAt: new Date(paidAt),
    },
  });

beforeAll(async () => {
  signOut();
  await resetDb();
  const plan = await prisma.plan.create({
    data: {
      code: "basic",
      name: "Basic",
      priceMonthly: 50000,
      maxCashiers: 2,
      features: { export: false, fullReports: false },
    },
  });
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
  cashier = await prisma.user.create({
    data: {
      laundryId: a.laundry.id,
      name: "Dimas",
      email: "dimas@example.test",
      role: "cashier",
    },
  });
  await Promise.all(
    [a.owner, b.owner, cashier].map((u) => addCredential(u.id)),
  );
  await prisma.order.updateMany({
    data: { createdAt: new Date("2026-12-26T01:00:00Z") },
  });
  // Order batal dan order terhapus tidak boleh ikut dihitung.
  const { id: _id, items: _items, ...copy } = a.order;
  void _id;
  void _items;
  const createdAt = new Date("2026-12-26T02:00:00Z");
  await prisma.order.create({
    data: {
      ...copy,
      createdAt,
      code: "BATAL",
      publicToken: "batal0000000",
      status: "cancelled",
    },
  });
  const deleted = await prisma.order.create({
    data: {
      ...copy,
      createdAt,
      code: "HAPUS",
      publicToken: "hapus0000000",
      deletedAt: now,
    },
  });
  await pay(a, 1000, "2026-12-25T17:00:00Z"); // 26 Des 00.00 WIB: hari ini
  await pay(a, 200, "2026-12-25T16:59:59Z", "qris", cashier.id); // 25 Des
  await pay(a, 30, "2026-12-20T16:59:59Z", "transfer"); // Minggu lalu, bulan ini
  await pay(a, 4, "2026-11-30T16:59:59Z"); // bulan lalu, masih 30 hari terakhir
  await pay(a, 5000, "2026-11-20T03:00:00Z"); // di luar grafik
  await pay(a, 70000, "2026-12-26T01:00:00Z", "cash", a.owner.id, deleted.id);
  await pay(b, 900000, "2026-12-26T01:00:00Z");
});

afterAll(() => prisma.$disconnect());

const filter = (params: Record<string, string> = {}) =>
  parseReportFilter((key) => params[key], now);

describe("dasbor", () => {
  it("omzet hari/minggu/bulan menurut WIB, tanpa laundry lain dan order terhapus", async () => {
    const stats = await dashboard(tenantDb(a.laundry.id), now);
    expect(stats.revenue).toEqual({ today: 1000, week: 1200, month: 1230 });
    expect(stats.chart).toHaveLength(30);
    expect(stats.chart[0]!.day).toBe("2026-11-27");
    expect(stats.chart.at(-1)).toEqual({ day: "2026-12-26", amount: 1000 });
    expect(stats.chart.reduce((sum, p) => sum + p.amount, 0)).toBe(1234);
    expect(stats.topServices).toEqual([
      {
        id: String(a.service.id),
        name: "Cuci Kering Setrika",
        unit: "kg",
        qty: "3.5",
        amount: 24500,
      },
    ]);
  });

  it("order batal dan terhapus tidak dihitung", async () => {
    const db = tenantDb(a.laundry.id);
    expect(await ordersToday(db, now)).toBe(1);
    expect(await openOrderCounts(db)).toEqual({ received: 1 });
  });
});

describe("laporan", () => {
  it("rekap cocok dengan daftar transaksi", async () => {
    const db = tenantDb(a.laundry.id);
    const recap = await paymentRecap(db, filter());
    expect(recap.total).toEqual({ count: 3, amount: 1230 });
    expect(recap.methods).toEqual({
      cash: { count: 1, amount: 1000 },
      qris: { count: 1, amount: 200 },
      transfer: { count: 1, amount: 30 },
    });
    expect(recap.cashiers).toMatchObject([
      { label: "Owner a", count: 2, amount: 1030, cash: 1000 },
      { label: "Dimas", count: 1, amount: 200, cash: 0 },
    ]);
    const rows = await listPayments(db, filter());
    expect(rows.map((r) => r.amount)).toEqual([1000, 200, 30]);
  });

  it("filter metode dan kasir; id milik laundry lain tidak menghasilkan apa pun", async () => {
    const db = tenantDb(a.laundry.id);
    const total = async (params: Record<string, string>) =>
      (await paymentRecap(db, filter(params))).total.amount;
    expect(await total({ method: "qris" })).toBe(200);
    expect(await total({ cashier: String(cashier.id) })).toBe(200);
    expect(await total({ cashier: String(b.owner.id) })).toBe(0);
    expect(await total({ from: "2026-12-26", to: "2026-12-26" })).toBe(1000);
  });

  it("isian URL yang salah kembali ke bawaan", () => {
    const month = { from: "2026-12-01", to: "2026-12-26" };
    expect(filter()).toEqual({ ...month, method: "", cashier: "" });
    expect(
      filter({ from: "x", to: "2026-02-31", method: "emas", cashier: "1;" }),
    ).toEqual({ ...month, method: "", cashier: "" });
    expect(filter({ from: "2026-12-20", to: "2026-12-10" })).toMatchObject({
      from: "2026-12-10",
      to: "2026-12-20",
    });
    expect(filter({ from: "2000-01-01", to: "2026-12-26" }).from).toBe(
      "2025-12-26",
    );
  });

  it("aktivitas kasir hanya miliknya", async () => {
    const mine = await cashierActivity(tenantDb(a.laundry.id), cashier.id, now);
    expect(mine).toMatchObject({
      orderCount: 0,
      paymentCount: 1,
      paymentAmount: 200,
    });
    expect(mine.history).toHaveLength(1);
    const other = await cashierActivity(
      tenantDb(b.laundry.id),
      cashier.id,
      now,
    );
    expect(other.history).toEqual([]);
  });
});

describe("ekspor", () => {
  const get = (query: string) =>
    GET(new NextRequest(`http://localhost:3000/app/reports/export?${query}`));
  const period = "from=2026-12-01&to=2026-12-26";

  it("ditolak tanpa sesi, untuk kasir, dan untuk paket Basic", async () => {
    signOut();
    expect((await get(period)).status).toBe(401);
    await signIn(cashier.email);
    expect((await get(period)).status).toBe(403);
    await signIn(a.owner.email);
    const where = { laundryId: a.laundry.id };
    await prisma.subscription.updateMany({ where, data: { status: "active" } });
    expect((await get(period)).status).toBe(403);
    await prisma.subscription.updateMany({ where, data: { status: "trial" } });
  });

  it("Excel berisi angka dan jam WIB, hanya milik laundry sendiri", async () => {
    await signIn(a.owner.email);
    const res = await get(`${period}&format=xlsx`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toContain(
      "laporan-2026-12-01-2026-12-26.xlsx",
    );
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await res.arrayBuffer());
    const sheet = book.getWorksheet("Transaksi")!;
    expect(sheet.rowCount).toBe(4);
    const last = sheet.getRow(4);
    expect(last.getCell(6).value).toBe(1000);
    expect((last.getCell(1).value as Date).toISOString()).toBe(
      "2026-12-26T00:00:00.000Z",
    );
    const total = book
      .getWorksheet("Ringkasan")!
      .getSheetValues()
      .find((row) => Array.isArray(row) && row[1] === "Total");
    expect(total).toEqual([undefined, "Total", 3, 1230]);
  });

  it("PDF transaksi dan piutang terbentuk", async () => {
    await signIn(a.owner.email);
    for (const query of [period, "type=receivables"]) {
      const res = await get(`${query}&format=pdf`);
      expect(res.headers.get("content-type")).toBe("application/pdf");
      expect(Buffer.from(await res.arrayBuffer()).toString("latin1")).toMatch(
        /^%PDF/,
      );
    }
  });
});
