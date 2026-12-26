import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import sharp from "sharp";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addCredential, signIn, signOut } from "./session";
import { GET as getPublicFile } from "@/app/api/files/[key]/route";
import { GET as getProof } from "@/app/api/proofs/[id]/route";
import { GET as exportReport } from "@/app/app/reports/export/route";
import {
  activateLaundry,
  approvePayment,
  extendSubscription,
  rejectPayment,
  suspendLaundry,
  updatePlan,
} from "@/server/actions/admin";
import { saveCustomer } from "@/server/actions/customers";
import { createOrder, searchCustomers } from "@/server/actions/orders";
import { recordPayment } from "@/server/actions/payments";
import { createCashier, setCashierActive } from "@/server/actions/staff";
import { submitRenewal } from "@/server/actions/subscription";
import {
  adminSummary,
  getLaundry,
  listLaundries,
  ordersThisMonth,
  pendingPayments,
  reviewedPayments,
} from "@/server/admin";
import type { LaundryView } from "@/lib/laundry-list";
import { adminDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import { publicPlans } from "@/server/public-plans";
import { setGateway } from "@/server/services/whatsapp";
import { deliver } from "@/server/services/whatsapp/deliver";
import { FakeGateway } from "@/server/services/whatsapp/fake";
import {
  sendSubscriptionReminders,
  syncSubscriptions,
} from "@/server/services/subscription";
import { createLaundry, resetDb } from "./fixtures";

const sendEmail = vi.hoisted(() =>
  vi.fn<
    (mail: { to: string; subject: string; text: string }) => Promise<void>
  >(),
);
vi.mock("@/server/email", () => ({ sendEmail }));

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
const DAY = 86_400_000;
const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);
const cashierEmail = "dimas@example.test";
const adminEmail = "admin@example.test";
let a: Fixture;
let b: Fixture;
let basicId: string;
let proId: string;
let cashierId: bigint;
let proof: File;
let storage: string;

beforeAll(async () => {
  storage = await mkdtemp(join(tmpdir(), "laundryku-proof-"));
  vi.stubEnv("STORAGE_DIR", storage);
  vi.stubEnv("BILLING_BANK_NAME", "Bank Contoh");
  vi.stubEnv("BILLING_BANK_ACCOUNT_NAME", "LaundryKu Uji");
  vi.stubEnv("BILLING_BANK_ACCOUNT_NUMBER", "0000000000");
  vi.stubEnv("BILLING_QRIS_URL", "");
  const png = await sharp({
    create: { width: 20, height: 20, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();
  proof = new File([new Uint8Array(png)], "bukti.png", { type: "image/png" });
});

beforeEach(async () => {
  signOut();
  sendEmail.mockReset();
  vi.stubEnv("PLATFORM_WA_TOKEN", "");
  await resetDb();
  const [basic, pro] = await prisma.plan.createManyAndReturn({
    data: [
      { code: "basic", name: "Basic", priceMonthly: 50000, features: {} },
      {
        code: "pro",
        name: "Pro",
        priceMonthly: 100000,
        features: { export: true, fullReports: true, lain: true },
      },
    ],
  });
  basicId = String(basic!.id);
  proId = String(pro!.id);
  a = await createLaundry("a", basic!.id);
  b = await createLaundry("b", basic!.id);
  const [cashier, admin] = await prisma.user.createManyAndReturn({
    data: [
      {
        laundryId: a.laundry.id,
        name: "Dimas",
        email: cashierEmail,
        role: "cashier",
      },
      { name: "Admin", email: adminEmail, role: "super_admin" },
    ],
  });
  cashierId = cashier!.id;
  for (const id of [a.owner.id, b.owner.id, cashierId, admin!.id]) {
    await addCredential(id);
  }
  await signIn(a.owner.email);
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(storage, { recursive: true, force: true });
  await prisma.$disconnect();
});

const setSubscription = (
  f: Fixture,
  status: "trial" | "active" | "grace" | "expired",
  endsAt: Date,
) =>
  prisma.subscription.update({
    where: { id: f.subscription.id },
    data: { status, endsAt },
  });
const subscriptionOf = (f: Fixture) =>
  prisma.subscription.findUniqueOrThrow({ where: { id: f.subscription.id } });

function renewal(changes: Record<string, string | File> = {}) {
  const data = new FormData();
  const values = {
    planId: basicId,
    months: "1",
    method: "transfer",
    amount: "50000",
    file: proof,
    ...changes,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const lastPayment = () =>
  prisma.subscriptionPayment.findFirstOrThrow({ orderBy: { id: "desc" } });
const orderInput = () => ({
  customerId: String(a.customer.id),
  items: [{ serviceId: String(a.service.id), qty: "2" }],
  discountType: "amount",
  discountValue: "",
  notes: "",
});

const newCustomer = {
  name: "Baru",
  phone: "081200001111",
  address: "",
  notes: "",
  waOptOut: false,
};

describe("mode baca saja (§19.1)", () => {
  // Kolom status sengaja masih "active": akses tidak boleh menunggu worker.
  const expire = () => setSubscription(a, "active", daysFromNow(-4));

  it("menolak order, pelanggan, pembayaran, dan kasir baru", async () => {
    await expire();
    const results = [
      await createOrder(orderInput()),
      await saveCustomer(null, newCustomer),
      await recordPayment(String(a.order.id), {
        amount: "1000",
        method: "cash",
        note: "",
      }),
      await createCashier({
        name: "Baru",
        phone: "081200002222",
        email: "",
        password: "kasir-rahasia-1",
      }),
    ];
    for (const result of results) {
      expect(result).toMatchObject({
        ok: false,
        error: expect.stringContaining("Langganan habis"),
      });
    }
    expect(await prisma.order.count()).toBe(2);
    expect(await prisma.payment.count()).toBe(0);
  });

  it("data tetap bisa dibaca, dan kasir tetap bisa dikeluarkan", async () => {
    await expire();
    expect(await searchCustomers("Rina")).toHaveLength(1);
    expect(await setCashierActive(String(cashierId), false)).toEqual({
      ok: true,
    });
    expect(await setCashierActive(String(cashierId), true)).toMatchObject({
      ok: false,
    });
  });

  it("order masih bisa dicatat selama masa tenggang", async () => {
    await setSubscription(a, "grace", daysFromNow(-2));
    expect(await createOrder(orderInput())).toMatchObject({ ok: true });
  });

  it("laundry lain tidak ikut terkunci", async () => {
    await expire();
    await signIn(b.owner.email);
    expect(await saveCustomer(null, newCustomer)).toMatchObject({ ok: true });
  });

  it("ekspor paket Pro ikut tertutup saat habis", async () => {
    const url = "http://localhost:3000/app/reports/export?format=xlsx";
    expect((await exportReport(new NextRequest(url))).status).toBe(200);
    await expire();
    expect((await exportReport(new NextRequest(url))).status).toBe(403);
  });
});

describe("bukti bayar", () => {
  it("disimpan sebagai menunggu walau langganan sudah habis", async () => {
    await setSubscription(a, "expired", daysFromNow(-40));
    expect(await submitRenewal(renewal())).toEqual({ ok: true });
    const payment = await lastPayment();
    expect(payment).toMatchObject({
      laundryId: a.laundry.id,
      status: "pending",
      months: 1,
    });
    expect(payment.amount.toFixed(0)).toBe("50000");
    expect((await subscriptionOf(a)).status).toBe("expired");
    expect(sendEmail.mock.calls.map(([m]) => m.to)).toEqual([adminEmail]);
  });

  it("jumlah, status, dan laundry dari client tidak dipakai", async () => {
    expect(
      await submitRenewal(renewal({ planId: proId, amount: "50000" })),
    ).toMatchObject({ ok: false });
    await submitRenewal(
      renewal({
        planId: proId,
        months: "12",
        amount: "1000000",
        status: "approved",
        laundryId: String(b.laundry.id),
      }),
    );
    expect(await lastPayment()).toMatchObject({
      laundryId: a.laundry.id,
      status: "pending",
      months: 12,
    });
    expect(await prisma.subscriptionPayment.count()).toBe(1);
  });

  it("menolak paket nonaktif, lama aneh, dan file bukan gambar", async () => {
    await prisma.plan.update({
      where: { id: BigInt(proId) },
      data: { isActive: false },
    });
    const attempts: Record<string, string | File>[] = [
      { planId: proId, amount: "100000" },
      { months: "2", amount: "100000" },
      { method: "qris" }, // QRIS tidak diisi di env
      { file: new File(["bukan gambar"], "x.png", { type: "image/png" }) },
    ];
    for (const changes of attempts) {
      expect(await submitRenewal(renewal(changes))).toMatchObject({
        ok: false,
      });
    }
    expect(await prisma.subscriptionPayment.count()).toBe(0);
  });

  it("klik ganda hanya membuat satu bukti dan tidak meninggalkan file", async () => {
    const before = (await readdir(storage)).length;
    const results = await Promise.all([
      submitRenewal(renewal()),
      submitRenewal(renewal()),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.subscriptionPayment.count()).toBe(1);
    expect(await readdir(storage)).toHaveLength(before + 1);
  });

  it("kasir tidak bisa mengirim bukti", async () => {
    await signIn(cashierEmail);
    expect(await submitRenewal(renewal())).toMatchObject({ ok: false });
    expect(await prisma.subscriptionPayment.count()).toBe(0);
  });

  it("gambarnya hanya untuk owner pengirim dan admin", async () => {
    await submitRenewal(renewal());
    const { id, proofPath } = await lastPayment();
    const status = async () =>
      (
        await getProof(new Request("http://localhost:3000"), {
          params: Promise.resolve({ id: String(id) }),
        })
      ).status;
    expect(await status()).toBe(200);
    await signIn(adminEmail);
    expect(await status()).toBe(200);
    for (const email of [b.owner.email, cashierEmail]) {
      await signIn(email);
      expect(await status()).toBe(404);
    }
    signOut();
    expect(await status()).toBe(404);
    const publicFile = await getPublicFile(
      new Request("http://localhost:3000"),
      { params: Promise.resolve({ key: proofPath! }) },
    );
    expect(publicFile.status).toBe(404);
  });
});

describe("panel admin", () => {
  it("owner dan kasir ditolak di semua aksi", async () => {
    await submitRenewal(renewal());
    const id = String((await lastPayment()).id);
    const laundry = String(a.laundry.id);
    for (const email of [a.owner.email, cashierEmail]) {
      await signIn(email);
      const results = [
        await approvePayment(id),
        await rejectPayment(id, { note: "x" }),
        await extendSubscription(laundry, {
          kind: "active",
          planId: proId,
          days: "30",
          note: "x",
        }),
        await suspendLaundry(laundry, { note: "x" }),
        await activateLaundry(laundry),
        await updatePlan(basicId, {
          priceMonthly: "1",
          maxCashiers: "",
          isActive: true,
          features: { fullReports: true, export: true, autoReminders: true },
        }),
      ];
      for (const result of results) {
        expect(result).toEqual({
          ok: false,
          error: "Anda tidak punya izin untuk tindakan ini",
        });
      }
      await expect(adminDb()).rejects.toThrow();
    }
    expect((await lastPayment()).status).toBe("pending");
  });

  it("menerima bukti memperpanjang dan mengganti paket, sekali saja", async () => {
    await setSubscription(a, "expired", daysFromNow(-10));
    await submitRenewal(renewal({ planId: proId, amount: "100000" }));
    const id = String((await lastPayment()).id);
    await signIn(adminEmail);
    const results = await Promise.all([approvePayment(id), approvePayment(id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const subscription = await subscriptionOf(a);
    expect(subscription).toMatchObject({
      status: "active",
      planId: BigInt(proId),
    });
    expect(
      Math.abs(subscription.endsAt.getTime() - daysFromNow(30).getTime()),
    ).toBeLessThan(60_000);
    expect(await rejectPayment(id, { note: "salah" })).toMatchObject({
      ok: false,
    });
    expect(sendEmail.mock.calls.at(-1)![0].to).toBe(a.owner.email);
    expect((await subscriptionOf(b)).status).toBe("trial");
    // Laundry A langsung bisa mencatat order lagi.
    await signIn(a.owner.email);
    expect(await createOrder(orderInput())).toMatchObject({ ok: true });
  });

  it("menolak bukti butuh alasan dan tidak mengubah langganan", async () => {
    await submitRenewal(renewal());
    const id = String((await lastPayment()).id);
    const before = await subscriptionOf(a);
    await signIn(adminEmail);
    expect(await rejectPayment(id, { note: " " })).toMatchObject({ ok: false });
    expect(await rejectPayment(id, { note: "Jumlah kurang" })).toEqual({
      ok: true,
    });
    expect((await subscriptionOf(a)).endsAt).toEqual(before.endsAt);
    // Setelah ditolak, owner bisa mengirim ulang.
    await signIn(a.owner.email);
    expect(await submitRenewal(renewal())).toEqual({ ok: true });
  });

  it("masa coba tambahan dihitung dari tanggal berakhir dan tercatat", async () => {
    const before = await subscriptionOf(a);
    await signIn(adminEmail);
    expect(
      await extendSubscription(String(a.laundry.id), {
        kind: "trial",
        planId: basicId,
        days: "14",
        note: "Baru pindah toko",
      }),
    ).toEqual({ ok: true });
    const after = await subscriptionOf(a);
    expect(after.endsAt.getTime() - before.endsAt.getTime()).toBe(14 * DAY);
    const laundry = await getLaundry(await adminDb(), a.laundry.id);
    expect(laundry!.activityLogs[0]).toMatchObject({
      action: "admin.subscription_extended",
      changes: { note: "Baru pindah toko" },
    });
  });

  it("laundry yang dinonaktifkan tidak bisa dipakai sampai diaktifkan", async () => {
    await signIn(adminEmail);
    const id = String(a.laundry.id);
    expect(await suspendLaundry(id, { note: " " })).toMatchObject({
      ok: false,
    });
    const results = await Promise.all([
      suspendLaundry(id, { note: "Diminta pemilik" }),
      suspendLaundry(id, { note: "Diminta pemilik" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    // Alasannya sampai ke pemilik satu kali dan tersimpan di riwayat.
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0]![0]).toMatchObject({
      to: a.owner.email,
      text: expect.stringContaining("Diminta pemilik"),
    });
    expect(
      await prisma.activityLog.findMany({
        where: { action: "admin.laundry_suspended" },
        select: { laundryId: true, changes: true },
      }),
    ).toEqual([
      { laundryId: a.laundry.id, changes: { note: "Diminta pemilik" } },
    ]);
    await signIn(a.owner.email);
    expect(await createOrder(orderInput())).toMatchObject({
      ok: false,
      error: expect.stringContaining("dinonaktifkan"),
    });
    await expect(searchCustomers("Rina")).rejects.toThrow();
    await signIn(adminEmail);
    expect(await activateLaundry(id)).toEqual({ ok: true });
    expect(await activateLaundry(id)).toMatchObject({ ok: false });
    await signIn(a.owner.email);
    expect(await createOrder(orderInput())).toMatchObject({ ok: true });
  });

  it("ringkasan: MRR, masa coba, dan churn", async () => {
    await signIn(adminEmail);
    const db = await adminDb();
    expect(await adminSummary(db)).toMatchObject({
      mrr: 0,
      paying: 0,
      received: 0,
      payingAtStart: 0,
      counts: { "": 2, trial: 2, active: 0 },
    });
    const c = await createLaundry("c", BigInt(proId));
    for (const f of [a, c]) {
      await prisma.subscriptionPayment.create({
        data: {
          laundryId: f.laundry.id,
          subscriptionId: f.subscription.id,
          planId: f.subscription.planId,
          amount: 50000,
          months: 1,
          method: "transfer",
          status: "approved",
          reviewedAt: daysFromNow(-60),
        },
      });
    }
    await setSubscription(a, "active", daysFromNow(5));
    await setSubscription(c, "active", daysFromNow(-3.01));
    const summary = await adminSummary(db);
    expect(summary).toMatchObject({
      mrr: 50000,
      paying: 1,
      counts: { "": 3, trial: 1, active: 1, expired: 1 },
      lapsed: 1,
      payingAtStart: 2,
    });
    expect(summary.endingSoon.map((l) => l.id)).toEqual([a.laundry.id]);
    // Bukti yang masih diperiksa: belum dihitung berhenti. Setelah diterima masuk uang bulan ini.
    const payment = await prisma.subscriptionPayment.create({
      data: {
        laundryId: c.laundry.id,
        subscriptionId: c.subscription.id,
        planId: c.subscription.planId,
        amount: 100000,
        months: 1,
        method: "transfer",
      },
    });
    expect(await adminSummary(db)).toMatchObject({
      lapsed: 0,
      pendingPayments: 1,
      received: 0,
    });
    expect(await approvePayment(String(payment.id))).toEqual({ ok: true });
    expect(await adminSummary(db)).toMatchObject({
      received: 100000,
      receivedCount: 1,
      counts: { active: 2, expired: 0 },
    });
  });

  it("daftar laundry bisa dicari dan disaring, dengan jumlah order", async () => {
    await signIn(adminEmail);
    const db = await adminDb();
    await setSubscription(b, "active", daysFromNow(-9));
    const ids = async (q: string, view: LaundryView) =>
      (await listLaundries(db, { q, view, sort: "" })).rows.map((l) => l.id);
    expect(await ids("laundry a", "")).toEqual([a.laundry.id]);
    expect(await ids("", "expired")).toEqual([b.laundry.id]);
    expect(await ids("", "trial")).toEqual([a.laundry.id]);
    expect(await ids("0812-0000-0000", "")).toHaveLength(2);
    // Setiap laundry ada di tepat satu keadaan; jumlah tab mengikuti pencarian.
    const { counts } = await listLaundries(db, {
      q: "laundry b",
      view: "trial",
      sort: "",
    });
    expect(counts).toMatchObject({ "": 1, trial: 0, expired: 1 });
    const sorted = await listLaundries(db, { q: "", view: "", sort: "ends" });
    expect(sorted.rows.map((l) => l.id)).toEqual([a.laundry.id, b.laundry.id]);
    expect((await ordersThisMonth(db, [a.laundry.id])).get(a.laundry.id)).toBe(
      1,
    );
  });

  it("mengubah paket mempertahankan fitur lain yang tidak ada di form", async () => {
    await signIn(adminEmail);
    expect(
      await updatePlan(proId, {
        priceMonthly: "120000",
        maxCashiers: "5",
        isActive: true,
        features: { fullReports: true, export: false, autoReminders: true },
      }),
    ).toEqual({ ok: true });
    const plan = await prisma.plan.findUniqueOrThrow({
      where: { id: BigInt(proId) },
    });
    expect(plan.priceMonthly.toFixed(0)).toBe("120000");
    expect(plan.maxCashiers).toBe(5);
    expect(plan.features).toEqual({
      fullReports: true,
      export: false,
      autoReminders: true,
      lain: true,
    });
    // Tercatat siapa mengubah apa; menyimpan tanpa perubahan tidak menambah riwayat.
    const same = {
      priceMonthly: "120000",
      maxCashiers: "5",
      isActive: true,
      features: { fullReports: true, export: false, autoReminders: true },
    };
    expect(await updatePlan(proId, same)).toEqual({ ok: true });
    const logs = await prisma.planLog.findMany({ include: { user: true } });
    expect(logs).toHaveLength(1);
    expect(logs[0]!.user.email).toBe(adminEmail);
    expect(logs[0]!.changes).toMatchObject({
      "Harga per bulan": { from: "Rp100.000", to: "Rp120.000" },
      "Batas kasir aktif": { from: "tidak terbatas", to: "5" },
    });
  });

  it("paket terakhir tidak bisa ditutup, juga jika ditutup bersamaan", async () => {
    await signIn(adminEmail);
    const closed = (priceMonthly: string) => ({
      priceMonthly,
      maxCashiers: "",
      isActive: false,
      features: { fullReports: false, export: false, autoReminders: false },
    });
    const results = await Promise.all([
      updatePlan(basicId, closed("50000")),
      updatePlan(proId, closed("100000")),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await prisma.plan.count({ where: { isActive: true } })).toBe(1);
  });

  it("pendaftar yang belum verifikasi tidak dihitung dan tidak dikirimi email", async () => {
    await prisma.user.update({
      where: { id: b.owner.id },
      data: { emailVerified: false },
    });
    await signIn(adminEmail);
    const db = await adminDb();
    const { counts, endingSoon } = await adminSummary(db);
    expect(counts).toMatchObject({ trial: 1, unverified: 1 });
    expect(endingSoon.map((l) => l.id)).not.toContain(b.laundry.id);
    await suspendLaundry(String(b.laundry.id), { note: "Nomor palsu" });
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("tanggal yang dilihat admin sebelum menerima sama dengan hasilnya", async () => {
    await setSubscription(a, "active", daysFromNow(12));
    await submitRenewal(renewal({ planId: proId, amount: "100000" }));
    await signIn(adminEmail);
    const db = await adminDb();
    const [shown] = await pendingPayments(db);
    expect(await approvePayment(String(shown!.id))).toEqual({ ok: true });
    const { endsAt } = await subscriptionOf(a);
    expect(Math.abs(endsAt.getTime() - shown!.endsAt.getTime())).toBeLessThan(
      60_000,
    );
    expect(await pendingPayments(db)).toEqual([]);
    expect((await reviewedPayments(db, "approved")).rows).toHaveLength(1);
    expect((await reviewedPayments(db, "rejected")).rows).toEqual([]);
  });
});

describe("harga di halaman depan", () => {
  it("mengikuti tabel paket dan menyembunyikan paket nonaktif", async () => {
    const before = await prisma.plan.findUniqueOrThrow({
      where: { id: BigInt(basicId) },
    });
    try {
      await prisma.plan.update({
        where: { id: before.id },
        data: { priceMonthly: 65_000 },
      });
      const plans = await publicPlans();
      expect(plans.map((p) => p.code)).toEqual(["basic", "pro"]);
      expect(plans[0]).toMatchObject({ priceMonthly: 65_000, features: [] });
      expect(plans[1]?.features).toContain("Laporan rinci per kasir");

      await prisma.plan.update({
        where: { id: before.id },
        data: { isActive: false },
      });
      expect((await publicPlans()).map((p) => p.code)).toEqual(["pro"]);
    } finally {
      await prisma.plan.update({
        where: { id: before.id },
        data: { priceMonthly: before.priceMonthly, isActive: before.isActive },
      });
    }
  });
});

describe("tugas terjadwal", () => {
  it("menyamakan kolom status dengan tanggalnya", async () => {
    await setSubscription(a, "active", daysFromNow(-1));
    await setSubscription(b, "trial", daysFromNow(-4));
    await syncSubscriptions();
    expect((await subscriptionOf(a)).status).toBe("grace");
    expect((await subscriptionOf(b)).status).toBe("expired");
  });

  it("pengingat terkirim sekali per tahap, lewat email dan nomor LaundryKu", async () => {
    vi.stubEnv("PLATFORM_WA_TOKEN", "token-laundryku");
    const gateway = new FakeGateway();
    const send = vi.spyOn(gateway, "send");
    setGateway(gateway);
    await setSubscription(a, "active", daysFromNow(3));
    // Dua worker bersamaan tetap satu pengingat.
    await Promise.all([
      sendSubscriptionReminders(),
      sendSubscriptionReminders(),
    ]);
    await sendSubscriptionReminders();
    expect(sendEmail.mock.calls.map(([m]) => m.to)).toEqual([a.owner.email]);
    const messages = await prisma.notification.findMany();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      laundryId: a.laundry.id,
      event: "subscription_reminder",
      customerPhone: a.laundry.phone,
    });
    expect(messages[0]!.body).toContain("/app/subscription");

    // Laundry ini belum menghubungkan WhatsApp sendiri; pesannya tetap terkirim.
    await deliver(messages[0]!.id, { hasSlot: true });
    expect(send).toHaveBeenCalledWith(
      "token-laundryku",
      a.laundry.phone,
      messages[0]!.body,
    );
    expect(
      await prisma.notification.findUnique({ where: { id: messages[0]!.id } }),
    ).toMatchObject({ status: "sent" });
  });

  it("tanpa token LaundryKu hanya email; laundry nonaktif dilewati", async () => {
    await setSubscription(a, "active", daysFromNow(7));
    await setSubscription(b, "active", daysFromNow(7));
    await prisma.laundry.update({
      where: { id: b.laundry.id },
      data: { status: "suspended" },
    });
    expect(await sendSubscriptionReminders()).toBe(1);
    expect(await prisma.notification.count()).toBe(0);
    expect(sendEmail.mock.calls.map(([m]) => m.to)).toEqual([a.owner.email]);
  });

  it("tidak mengingatkan email yang belum diverifikasi", async () => {
    await setSubscription(a, "trial", daysFromNow(3));
    const verified = (emailVerified: boolean) =>
      prisma.user.update({
        where: { id: a.owner.id },
        data: { emailVerified },
      });
    await verified(false);
    expect(await sendSubscriptionReminders()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
    await verified(true);
    expect(await sendSubscriptionReminders()).toBe(1);
  });

  it("tahap berikutnya dan setelah diperpanjang dikirim lagi", async () => {
    await setSubscription(a, "active", daysFromNow(7));
    await sendSubscriptionReminders();
    await setSubscription(a, "active", daysFromNow(3));
    await sendSubscriptionReminders();
    expect(sendEmail).toHaveBeenCalledTimes(2);
    await signIn(adminEmail);
    await extendSubscription(String(a.laundry.id), {
      kind: "active",
      planId: basicId,
      days: "4",
      note: "Uji",
    });
    await sendSubscriptionReminders();
    expect(sendEmail).toHaveBeenCalledTimes(3);
  });
});
