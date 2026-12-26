import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { addCredential, signIn, signOut } from "./session";
import { changeOrderStatus, createOrder } from "@/server/actions/orders";
import { recordPayment } from "@/server/actions/payments";
import {
  connectWhatsApp,
  getWhatsAppLink,
  removeWhatsApp,
  resendNotification,
  saveTemplate,
  sendReceipt,
} from "@/server/actions/whatsapp";
import { tenantDb } from "@/server/db";
import { prisma } from "@/server/prisma";
import {
  getWaDevice,
  listNotifications,
  sendsDoneMessage,
} from "@/server/queries";
import { sendQueue } from "@/server/queue";
import { GatewayError, setGateway } from "@/server/services/whatsapp";
import { getOrderDetail } from "@/server/order-detail";
import { deliver, HOURLY_LIMIT } from "@/server/services/whatsapp/deliver";
import { sealToken } from "@/server/services/whatsapp/device";
import { FakeGateway } from "@/server/services/whatsapp/fake";
import {
  checkDevices,
  deleteOldNotifications,
  requeueStuck,
  sendPickupReminders,
} from "@/server/services/whatsapp/scheduled";
import { backoffStrategy, startWorker } from "@/server/worker";
import { createLaundry, resetDb } from "./fixtures";

const sendEmail = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/server/email", () => ({ sendEmail }));

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;
let proId: bigint;
let gateway: FakeGateway;
const cashierEmail = "dimas@example.test";
const DAY = 86_400_000;

const connect = (f: Fixture, token = "token-uji") =>
  prisma.waDevice.create({
    data: {
      laundryId: f.laundry.id,
      provider: "fonnte",
      deviceToken: sealToken(token, f.laundry.id),
      phone: "6281200000000",
      status: "connected",
    },
  });

beforeAll(async () => {
  await sendQueue().waitUntilReady();
});

beforeEach(async () => {
  signOut();
  sendEmail.mockClear();
  await Promise.all([resetDb(), sendQueue().obliterate({ force: true })]);
  setGateway((gateway = new FakeGateway()));
  const plan = await prisma.plan.create({
    data: {
      code: "pro",
      name: "Pro",
      priceMonthly: 100000,
      features: { autoReminders: true },
    },
  });
  proId = plan.id;
  a = await createLaundry("a", plan.id);
  b = await createLaundry("b", plan.id);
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

afterAll(async () => {
  await sendQueue().close();
  await prisma.$disconnect();
});

const newOrder = () =>
  createOrder({
    customerId: String(a.customer.id),
    items: [{ serviceId: String(a.service.id), qty: "2,5" }],
    discountType: "amount",
    discountValue: "",
    notes: "",
  });
const messages = () => prisma.notification.findMany({ orderBy: { id: "asc" } });
const jobIds = async () =>
  (await sendQueue().getJobs(["waiting", "delayed"])).map(
    (job) => job.data.notificationId,
  );
const setOrder = (data: object, id = a.order.id) =>
  prisma.order.update({ where: { id }, data });
async function queued(over: object = {}) {
  const row = await prisma.notification.create({
    data: {
      laundryId: a.laundry.id,
      orderId: a.order.id,
      customerPhone: "6281234567890",
      event: "order_received",
      body: "Halo",
      ...over,
    },
  });
  return row.id;
}
const reload = (id: bigint) =>
  prisma.notification.findUniqueOrThrow({ where: { id } });

describe("pemicu", () => {
  it("tanpa WhatsApp terhubung, order tetap jalan dan tidak ada pesan", async () => {
    expect((await newOrder()).ok).toBe(true);
    expect(await messages()).toEqual([]);
  });

  it("tanpa pesan otomatis, chat siap kirim mengikuti keadaan order", async () => {
    const db = tenantDb(a.laundry.id);
    const id = String(a.order.id);
    const chat = async (tenant = db) => {
      const detail = await getOrderDetail(tenant, { role: "cashier" }, id);
      if (!detail) return null;
      const url = new URL(detail.chat.url);
      return {
        ...detail.chat,
        to: url.pathname.slice(1),
        text: url.searchParams.get("text"),
      };
    };
    expect(await chat()).toMatchObject({
      to: a.customer.phone,
      text: expect.stringContaining("sudah kami terima"),
      needed: false,
    });
    await prisma.order.update({
      where: { id: a.order.id },
      data: { status: "done" },
    });
    await signIn(a.owner.email);
    expect(
      await saveTemplate("order_done", {
        body: "{nama}, cucian {kode} beres & wangi",
        isActive: true,
      }),
    ).toEqual({ ok: true });
    expect(await chat()).toMatchObject({
      text: `${a.customer.name}, cucian ${a.order.code} beres & wangi`,
      needed: true,
    });
    // Sudah ada pesan otomatis: tidak diminta mengabari dua kali, kecuali nomornya terputus.
    await connect(a);
    expect(await chat()).toMatchObject({ needed: false });
    await prisma.waDevice.updateMany({ data: { status: "disconnected" } });
    expect(await chat()).toMatchObject({ needed: true });
    // Pelanggan yang menolak pesan hanya mendapat chat kosong.
    await prisma.customer.update({
      where: { id: a.customer.id },
      data: { waOptOut: true },
    });
    expect(await chat()).toMatchObject({
      text: null,
      filled: false,
      needed: false,
    });
    expect(await chat(tenantDb(b.laundry.id))).toBeNull();
    expect(await messages()).toEqual([]);
  });

  it("order baru membuat pesan dan job di antrean", async () => {
    await connect(a);
    expect((await newOrder()).ok).toBe(true);
    const [message, ...rest] = await messages();
    expect(rest).toEqual([]);
    expect(message).toMatchObject({
      laundryId: a.laundry.id,
      event: "order_received",
      status: "queued",
      customerPhone: "6281234567890",
    });
    expect(message!.body).toMatch(
      /^Halo Rina a, cucian Anda sudah kami terima di Laundry a\. Nota \S+, 2,5 kg Cuci Kering Setrika, total Rp17\.500\. .*http:\/\/localhost:3000\/s\/\w{12}$/,
    );
    expect(await jobIds()).toEqual([String(message!.id)]);
    expect(gateway.sent).toEqual([]); // tidak pernah dikirim di dalam request
  });

  it("status Selesai mengirim order_done, koreksi dari Diambil tidak", async () => {
    await connect(a);
    const id = String(a.order.id);
    await changeOrderStatus([id], "washing");
    expect(await messages()).toEqual([]);
    await changeOrderStatus([id], "done");
    expect(await messages()).toMatchObject([
      { event: "order_done", body: /Tagihan: Rp24\.500\./ as never },
    ]);
    expect(await jobIds()).toHaveLength(1);
    await changeOrderStatus([id], "picked_up");
    await signIn(a.owner.email);
    expect(await changeOrderStatus([id], "done")).toEqual({ ok: true });
    expect(await messages()).toHaveLength(1);
  });

  it("pemberitahuan di tombol Selesai cocok dengan pesan yang dibuat", async () => {
    const notice = (f: Fixture) => sendsDoneMessage(tenantDb(f.laundry.id));
    const id = String(a.order.id);
    await connect(b); // perangkat laundry lain tidak boleh ikut terbaca
    expect([await notice(a), await notice(b)]).toEqual([false, true]);
    await changeOrderStatus([id], "done");
    expect(await messages()).toEqual([]);

    await connect(a);
    expect(await notice(a)).toBe(true);
    await setOrder({ status: "washing" });
    await changeOrderStatus([id], "done");
    expect(await messages()).toHaveLength(1);

    await signIn(a.owner.email);
    await saveTemplate("order_done", { body: "Selesai", isActive: false });
    expect([await notice(a), await notice(b)]).toEqual([false, true]);
    await setOrder({ status: "washing" });
    await changeOrderStatus([id], "done");
    expect(await messages()).toHaveLength(1);
  });

  it("pembayaran: hanya saat lunas", async () => {
    await connect(a);
    const pay = (amount: string) =>
      recordPayment(String(a.order.id), {
        amount,
        method: "qris",
        cashReceived: "",
      });
    await pay("10000");
    expect(await messages()).toEqual([]);
    await pay("14500");
    expect(await messages()).toMatchObject([{ event: "payment_received" }]);
  });

  it("menghormati opt-out, event nonaktif, dan teks buatan laundry", async () => {
    await connect(a);
    await signIn(a.owner.email);
    expect(
      await saveTemplate("order_received", {
        body: "Hai {nama}!",
        isActive: true,
      }),
    ).toEqual({ ok: true });
    await newOrder();
    expect((await messages()).map((m) => m.body)).toEqual(["Hai Rina a!"]);

    await saveTemplate("order_received", { body: "Hai", isActive: false });
    await newOrder();
    expect(await messages()).toHaveLength(1);

    await saveTemplate("order_received", { body: "Hai", isActive: true });
    await prisma.customer.update({
      where: { id: a.customer.id },
      data: { waOptOut: true },
    });
    await newOrder();
    expect(await messages()).toHaveLength(1);
    expect(await sendReceipt(String(a.order.id))).toMatchObject({ ok: false });
  });

  it("Redis mati: order tetap tersimpan, pesannya disusulkan nanti", async () => {
    await connect(a);
    const store = globalThis as { sendQueue?: ReturnType<typeof sendQueue> };
    const healthy = store.sendQueue;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1");
    store.sendQueue = undefined;
    try {
      const started = Date.now();
      expect((await newOrder()).ok).toBe(true);
      expect(Date.now() - started).toBeLessThan(3000);
    } finally {
      // Tidak ditunggu: disconnect() baru selesai jika Redis hidup lagi.
      const dead = store.sendQueue as ReturnType<typeof sendQueue> | undefined;
      dead?.removeAllListeners("error").on("error", () => {});
      void dead?.disconnect().catch(() => {});
      store.sendQueue = healthy;
      vi.stubEnv("REDIS_URL", process.env.TEST_REDIS_URL!);
      log.mockRestore();
    }

    expect(await messages()).toMatchObject([{ status: "queued" }]);
    expect(await jobIds()).toEqual([]);
    const later = new Date(Date.now() + 2 * 60_000);
    await requeueStuck(later);
    await requeueStuck(later); // dua kali tidak membuat job dobel
    expect(await jobIds()).toHaveLength(1);
  });
});

describe("pengiriman", () => {
  it("mengirim sekali walau job dijalankan dua kali", async () => {
    await connect(a);
    const id = await queued();
    expect(await deliver(id)).toBeUndefined();
    expect(await deliver(id)).toBeUndefined();
    expect(gateway.sent).toEqual([{ to: "6281234567890", message: "Halo" }]);
    expect(await reload(id)).toMatchObject({
      status: "sent",
      attempts: 1,
      providerMessageId: "fake-1",
      sentAt: expect.any(Date),
    });
  });

  it("memberi jeda 2–5 detik per laundry, laundry lain tidak ikut menunggu", async () => {
    await connect(a);
    await connect(b);
    const ids = await Promise.all([queued(), queued(), queued()]);
    const waits = (await Promise.all(ids.map((id) => deliver(id))))
      .map((wait) => wait?.waitMs ?? 0)
      .sort((x, y) => x - y);
    expect(waits[0]).toBe(0);
    expect(waits[1]).toBeGreaterThan(1500);
    expect(waits[1]).toBeLessThanOrEqual(5000);
    expect(waits[2]! - waits[1]!).toBeGreaterThan(1500);
    expect(gateway.sent).toHaveLength(1);
    const other = await queued({
      laundryId: b.laundry.id,
      orderId: b.order.id,
    });
    expect(await deliver(other)).toBeUndefined();
  });

  it("berhenti di batas pesan per jam", async () => {
    await connect(a);
    const base = {
      laundryId: a.laundry.id,
      customerPhone: "62",
      event: "order_received" as const,
      body: "x",
      status: "sent" as const,
    };
    const sentAt = new Date(Date.now() - 50 * 60_000);
    await prisma.notification.createMany({
      data: Array.from({ length: HOURLY_LIMIT }, () => ({ ...base, sentAt })),
    });
    const id = await queued();
    const wait = await deliver(id, { hasSlot: true });
    expect(wait?.waitMs).toBeGreaterThan(9 * 60_000);
    expect(wait?.waitMs).toBeLessThanOrEqual(10 * 60_000);
    expect(gateway.sent).toEqual([]);
  });

  it("gangguan sementara dicoba lagi, lalu gagal di percobaan terakhir", async () => {
    await connect(a);
    const id = await queued();
    const down = () =>
      new GatewayError("temporary", "Fonnte tidak bisa dihubungi");
    gateway.failures.push(down(), down());
    await expect(deliver(id, { hasSlot: true })).rejects.toThrow();
    expect(await reload(id)).toMatchObject({ status: "queued", attempts: 1 });
    await deliver(id, { hasSlot: true, lastAttempt: true });
    expect(await reload(id)).toMatchObject({
      status: "failed",
      attempts: 2,
      error: "Fonnte tidak bisa dihubungi",
    });
    expect([1, 2, 3].map(backoffStrategy)).toEqual([60_000, 300_000, 900_000]);
  });

  it("nomor terputus menandai perangkat dan mengirim satu email ke owner", async () => {
    const device = await connect(a, "putus");
    const id = await queued();
    await expect(deliver(id, { hasSlot: true })).rejects.toThrow();
    await expect(deliver(id, { hasSlot: true })).rejects.toThrow();
    expect(
      await prisma.waDevice.findUnique({ where: { id: device.id } }),
    ).toMatchObject({ status: "disconnected" });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: a.owner.email }),
    );
  });

  it("tidak mengirim pesan yang sudah tidak cocok", async () => {
    await connect(a);
    const cases: [object, object][] = [
      [{ status: "picked_up" }, { event: "order_done" }],
      [{ status: "cancelled" }, {}],
      [{ status: "received" }, { event: "payment_received" }],
      [{}, { createdAt: new Date(Date.now() - 25 * 3_600_000) }],
    ];
    for (const [order, message] of cases) {
      await setOrder(order);
      const id = await queued(message);
      expect(await deliver(id, { hasSlot: true })).toBeUndefined();
      expect((await reload(id)).status).toBe("failed");
    }
    expect(gateway.sent).toEqual([]);
  });
});

describe("worker sungguhan", () => {
  let stop: (() => Promise<void>) | undefined;
  afterEach(async () => {
    await stop?.();
    stop = undefined;
  });

  it("memproses antrean berurutan dengan jeda, dan mengulang yang gagal", async () => {
    await connect(a);
    stop = await startWorker();
    gateway.failures.push(new GatewayError("temporary", "gangguan"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await newOrder();
    await vi.waitFor(
      async () => expect((await messages())[0]!.attempts).toBe(1),
      5000,
    );
    // Percobaan kedua dijadwalkan satu menit lagi.
    await vi.waitFor(async () => {
      const [job] = await sendQueue().getJobs(["delayed"]);
      expect(job?.delay).toBe(60_000);
    }, 5000);
    log.mockRestore();
    await newOrder();
    await newOrder();
    await vi.waitFor(() => expect(gateway.sent).toHaveLength(2), 15_000);
    await vi.waitFor(async () => {
      expect((await messages()).map((m) => m.status)).toEqual([
        "queued",
        "sent",
        "sent",
      ]);
    }, 5000);
    const [, second, third] = await messages();
    expect(
      Math.abs(third!.sentAt!.getTime() - second!.sentAt!.getTime()),
    ).toBeGreaterThan(1500);
  }, 30_000);
});

describe("tugas terjadwal", () => {
  const now = new Date();
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const later = (days: number) => new Date(now.getTime() + days * DAY);

  it("mengingatkan setelah 3 hari, paling banyak 2 kali dengan jeda 3 hari", async () => {
    await connect(a);
    await setOrder({ status: "done", doneAt: ago(2.9) });
    expect(await sendPickupReminders(now)).toBe(0);
    await setOrder({ doneAt: ago(3.1) });
    expect(
      (await Promise.all([1, 2, 3].map(() => sendPickupReminders(now)))).reduce(
        (sum, n) => sum + n,
      ),
    ).toBe(1);
    expect(await sendPickupReminders(later(2))).toBe(0);
    // Jam 09.00 tiga hari kemudian, walau pengingat pertama dibuat beberapa detik lewat.
    expect(await sendPickupReminders(new Date(later(3).getTime() - 5000))).toBe(
      1,
    );
    await prisma.notification.deleteMany();
    expect(await sendPickupReminders(later(9))).toBe(0);
  });

  it("tidak mengingatkan paket Basic, opt-out, cucian lama, atau tanpa WhatsApp", async () => {
    await setOrder({ status: "done", doneAt: ago(4) });
    expect(await sendPickupReminders(now)).toBe(0); // belum terhubung
    await connect(a);
    const basic = await prisma.plan.create({
      data: {
        code: "basic",
        name: "Basic",
        priceMonthly: 50000,
        features: { autoReminders: false },
      },
    });
    const plan = (planId: bigint, daysLeft: number) =>
      prisma.subscription.update({
        where: { id: a.subscription.id },
        data: {
          planId,
          status: "active",
          endsAt: new Date(now.getTime() + daysLeft * DAY),
        },
      });
    await plan(basic.id, 30);
    expect(await sendPickupReminders(now)).toBe(0);
    await plan(proId, -4);
    expect(await sendPickupReminders(now)).toBe(0);
    await plan(proId, 30);
    await setOrder({ doneAt: ago(31) });
    expect(await sendPickupReminders(now)).toBe(0);
    await setOrder({ doneAt: ago(4) });
    await prisma.messageTemplate.create({
      data: {
        laundryId: a.laundry.id,
        event: "pickup_reminder",
        body: "x",
        isActive: false,
      },
    });
    expect(await sendPickupReminders(now)).toBe(0);
    await prisma.messageTemplate.deleteMany();
    expect(
      await prisma.order.findUnique({ where: { id: a.order.id } }),
    ).toMatchObject({ reminderCount: 0 });
    expect(await sendPickupReminders(now)).toBe(1);
  });

  it("cek perangkat memperbarui status tiap laundry", async () => {
    await connect(a, "putus");
    const other = await connect(b);
    await prisma.waDevice.update({
      where: { id: other.id },
      data: { status: "disconnected" },
    });
    await checkDevices();
    const devices = await prisma.waDevice.findMany({
      orderBy: { laundryId: "asc" },
    });
    expect(devices.map((d) => d.status)).toEqual(["disconnected", "connected"]);
    await checkDevices();
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("menghapus riwayat lebih dari 180 hari", async () => {
    await queued({ status: "sent", createdAt: ago(181) });
    const recent = await queued({ status: "sent", createdAt: ago(179) });
    expect(await deleteOldNotifications(now)).toBe(1);
    expect((await messages()).map((m) => m.id)).toEqual([recent]);
  });
});

describe("pengaturan dan izin", () => {
  it("token disimpan terenkripsi dan tidak pernah keluar lagi", async () => {
    await signIn(a.owner.email);
    expect(await connectWhatsApp({ token: "salah-token" })).toMatchObject({
      ok: false,
      error: "Token Fonnte tidak valid",
    });
    expect(await prisma.waDevice.count()).toBe(0);
    expect(await connectWhatsApp({ token: "rahasia-putus" })).toEqual({
      ok: true,
    });
    expect(await getWhatsAppLink("qr")).toMatchObject({
      ok: true,
      connected: false,
    });
    expect(await connectWhatsApp({ token: "rahasia-baru" })).toEqual({
      ok: true,
    });
    expect(await getWhatsAppLink("qr")).toEqual({ ok: true, connected: true });
    const [device] = await prisma.waDevice.findMany();
    const db = tenantDb(a.laundry.id);
    const visible = [
      device!.deviceToken,
      await getWaDevice(db),
      await prisma.activityLog.findMany(),
    ];
    expect(
      JSON.stringify(visible, (_, v) => (typeof v === "bigint" ? `${v}` : v)),
    ).not.toMatch(/rahasia-/);
    expect(Object.keys((await getWaDevice(db))!)).not.toContain("deviceToken");
    expect(await removeWhatsApp()).toEqual({ ok: true });
    expect(await prisma.waDevice.count()).toBe(0);
  });

  it("kasir hanya boleh mengirim nota dan mengulang pesan", async () => {
    await connect(a);
    const denied = { ok: false, error: /izin/ as never };
    expect(await connectWhatsApp({ token: "token-baru" })).toMatchObject(
      denied,
    );
    expect(await getWhatsAppLink("qr")).toMatchObject(denied);
    expect(await removeWhatsApp()).toMatchObject(denied);
    expect(
      await saveTemplate("order_done", { body: "x", isActive: true }),
    ).toMatchObject(denied);
    expect(await sendReceipt(String(a.order.id))).toEqual({ ok: true });
    expect(await sendReceipt(String(a.order.id))).toMatchObject({
      ok: false,
      error: "Pesan ini masih menunggu dikirim",
    });
    signOut();
    expect(await sendReceipt(String(a.order.id))).toMatchObject({ ok: false });
  });

  it("pesan gagal dikirim ulang dengan isi terbaru", async () => {
    await connect(a);
    const failed = await queued({ status: "failed", body: "lama" });
    const db = tenantDb(a.laundry.id);
    expect(await listNotifications(db)).toMatchObject([{ canResend: true }]);
    expect(await resendNotification(String(failed))).toEqual({ ok: true });
    expect(await listNotifications(db)).toMatchObject([
      { status: "queued", canResend: false },
      { status: "failed", canResend: false },
    ]);
    expect((await messages())[1]!.body).toContain("Rina a");
  });
});

describe("isolasi tenant", () => {
  it("laundry A tidak menyentuh pesan, order, template, atau token laundry B", async () => {
    await connect(a);
    await connect(b);
    const foreign = await queued({
      laundryId: b.laundry.id,
      orderId: b.order.id,
      status: "failed",
    });
    expect(await resendNotification(String(foreign))).toMatchObject({
      ok: false,
      error: "Pesan tidak ditemukan",
    });
    expect(await sendReceipt(String(b.order.id))).toMatchObject({
      ok: false,
      error: "Order tidak ditemukan",
    });
    expect(await listNotifications(tenantDb(a.laundry.id))).toEqual([]);

    await prisma.messageTemplate.create({
      data: {
        laundryId: b.laundry.id,
        event: "order_received",
        body: "teks milik B",
      },
    });
    await sendReceipt(String(a.order.id));
    const own = (await messages()).filter((m) => m.laundryId === a.laundry.id);
    expect(own).toHaveLength(1);
    expect(own[0]!.body).not.toContain("teks milik B");
  });

  it("token laundry A yang disalin ke laundry B tidak bisa dipakai", async () => {
    const mine = await connect(a);
    const theirs = await connect(b);
    await prisma.waDevice.update({
      where: { id: theirs.id },
      data: { deviceToken: mine.deviceToken },
    });
    const id = await queued({ laundryId: b.laundry.id, orderId: b.order.id });
    await deliver(id);
    expect(gateway.sent).toEqual([]);
    expect((await reload(id)).status).toBe("failed");
  });
});
