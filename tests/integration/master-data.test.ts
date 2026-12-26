import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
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
import { saveCustomer } from "@/server/actions/customers";
import { saveService, setServiceActive } from "@/server/actions/services";
import {
  finishOnboarding,
  updateBank,
  updateImage,
  updateProfile,
  updateReceipt,
} from "@/server/actions/settings";
import { prisma } from "@/server/prisma";
import { readImage } from "@/server/storage";
import { createLaundry, resetDb } from "./fixtures";

type Fixture = Awaited<ReturnType<typeof createLaundry>>;
let a: Fixture;
let b: Fixture;
let cashierEmail: string;
let storage: string;

const service = {
  name: "Bed cover",
  unit: "pcs",
  price: "25.000",
  durationHours: "48",
  minQty: "0",
};
const customer = {
  name: "Budi",
  phone: "0813 0000 1111",
  address: "",
  notes: "",
  waOptOut: false,
};
const bank = {
  bankName: "BCA",
  bankAccountName: "Sari",
  bankAccountNumber: "1234567",
};
const profile = {
  name: "Baru",
  phone: "081234567890",
  address: "Jl. Mawar",
  openingHours: "",
};
const receipt = {
  invoicePrefix: "bj",
  weightRounding: "0.5",
  receiptFooter: "",
};

beforeAll(async () => {
  storage = await mkdtemp(path.join(tmpdir(), "laundryku-"));
  vi.stubEnv("STORAGE_DIR", storage);
});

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
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(storage, { recursive: true, force: true });
});

function imageForm(kind: string, file?: File) {
  const form = new FormData();
  form.set("kind", kind);
  if (file) form.set("file", file);
  return form;
}

describe("hak akses", () => {
  const ownerOnly = () => [
    saveService(null, service),
    setServiceActive(String(a.service.id), false),
    updateProfile(profile),
    updateBank(bank),
    updateReceipt(receipt),
    updateImage(imageForm("logo")),
  ];

  it("tanpa login semua ditolak", async () => {
    const results = await Promise.all([
      ...ownerOnly(),
      saveCustomer(null, customer),
    ]);
    for (const r of results)
      expect(r).toMatchObject({ ok: false, error: /Sesi/ as never });
  });

  it("kasir hanya boleh mengelola pelanggan", async () => {
    await signIn(cashierEmail);
    for (const r of await Promise.all(ownerOnly())) {
      expect(r).toEqual({
        ok: false,
        error: "Anda tidak punya izin untuk tindakan ini",
      });
    }
    await expect(finishOnboarding()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(
      await prisma.laundry.findUnique({ where: { id: a.laundry.id } }),
    ).toMatchObject({ name: "Laundry a" });
    expect(await saveCustomer(null, customer)).toMatchObject({ ok: true });
  });
});

describe("isolasi tenant", () => {
  it("owner A tidak bisa mengubah layanan atau pelanggan B", async () => {
    await signIn(a.owner.email);
    const results = [
      await saveService(String(b.service.id), service),
      await setServiceActive(String(b.service.id), false),
      await saveCustomer(String(b.customer.id), customer),
    ];
    for (const r of results)
      expect(r).toMatchObject({ ok: false, error: /tidak ditemukan/ as never });
    expect(
      await prisma.service.findUnique({ where: { id: b.service.id } }),
    ).toMatchObject({
      name: "Cuci Kering Setrika",
      isActive: true,
    });
    expect(
      await prisma.customer.findUnique({ where: { id: b.customer.id } }),
    ).toMatchObject({ name: "Rina b" });
  });

  it("laundryId dan kolom lain dari input diabaikan", async () => {
    await signIn(a.owner.email);
    const extra = { laundryId: b.laundry.id, id: 999n, status: "suspended" };
    expect(await saveCustomer(null, { ...customer, ...extra })).toMatchObject({
      ok: true,
    });
    expect(await updateProfile({ ...profile, ...extra })).toEqual({ ok: true });
    expect(
      await prisma.customer.count({ where: { laundryId: b.laundry.id } }),
    ).toBe(1);
    expect(
      await prisma.laundry.findUnique({ where: { id: a.laundry.id } }),
    ).toMatchObject({
      name: "Baru",
      status: "active",
    });
    expect(
      await prisma.laundry.findUnique({ where: { id: b.laundry.id } }),
    ).toMatchObject({ name: "Laundry b" });
  });
});

describe("layanan & pelanggan", () => {
  beforeEach(() => signIn(a.owner.email));

  it("menyimpan layanan; perubahan harga tercatat dan order lama tidak berubah", async () => {
    expect(await saveService(null, service)).toEqual({ ok: true });
    const created = await prisma.service.findFirstOrThrow({
      where: { name: "Bed cover" },
    });
    expect([created.price.toString(), created.laundryId]).toEqual([
      "25000",
      a.laundry.id,
    ]);

    const input = {
      name: "Kiloan",
      unit: "kg",
      price: "8000",
      durationHours: "72",
      minQty: "2,5",
    };
    await saveService(String(a.service.id), input);
    await saveService(String(a.service.id), input); // harga sama: tidak dicatat lagi
    const logs = await prisma.activityLog.findMany({
      where: { action: "service.price_changed" },
    });
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      userId: a.owner.id,
      changes: { from: "7000", to: "8000" },
    });
    const item = await prisma.orderItem.findFirstOrThrow({
      where: { serviceId: a.service.id },
    });
    expect([item.price.toString(), item.serviceName]).toEqual([
      "7000",
      "Cuci Kering Setrika",
    ]);
  });

  it("nomor pelanggan dinormalisasi dan tidak boleh dobel di satu laundry", async () => {
    expect(await saveCustomer(null, customer)).toMatchObject({ ok: true });
    expect(
      await prisma.customer.count({ where: { phone: "6281300001111" } }),
    ).toBe(1);
    expect(
      await saveCustomer(null, { ...customer, phone: "+62 813-0000-1111" }),
    ).toMatchObject({
      ok: false,
      fieldErrors: { phone: [expect.stringContaining("sudah terdaftar")] },
    });
  });
});

describe("pengaturan", () => {
  beforeEach(() => signIn(a.owner.email));

  it("menyimpan profil, rekening, dan nota; perubahan rekening tercatat", async () => {
    for (const r of [
      await updateProfile(profile),
      await updateBank(bank),
      await updateReceipt(receipt),
    ]) {
      expect(r).toEqual({ ok: true });
    }
    const saved = await prisma.laundry.findUniqueOrThrow({
      where: { id: a.laundry.id },
    });
    expect(saved).toMatchObject({
      phone: "6281234567890",
      openingHours: null,
      invoicePrefix: "BJ",
      ...bank,
    });
    expect(saved.weightRounding.toString()).toBe("0.5");
    expect(
      await prisma.activityLog.count({
        where: { action: "laundry.bank_updated" },
      }),
    ).toBe(1);
  });

  it("gambar disimpan ulang sebagai PNG, dan gambar lama dihapus saat diganti", async () => {
    const jpeg = await sharp({
      create: { width: 2000, height: 1000, channels: 3, background: "red" },
    })
      .jpeg()
      .toBuffer();
    const file = () =>
      new File([new Uint8Array(jpeg)], "../../qris.jpg", {
        type: "image/jpeg",
      });
    expect(await updateImage(imageForm("qris", file()))).toEqual({ ok: true });
    const first = (
      await prisma.laundry.findUniqueOrThrow({ where: { id: a.laundry.id } })
    ).qrisPath!;
    const meta = await sharp((await readImage(first))!).metadata();
    expect([meta.format, meta.width]).toEqual(["png", 1200]);

    await updateImage(imageForm("qris", file()));
    expect(await readImage(first)).toBeNull();
    expect(await readdir(storage)).toHaveLength(1);
    await updateImage(imageForm("qris"));
    expect(await readdir(storage)).toHaveLength(0);
  });

  it("menolak file bukan gambar, SVG, terlalu besar, dan path traversal", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>`;
    for (const file of [
      new File(["bukan gambar"], "x.png", { type: "image/png" }),
      new File([svg], "x.png", { type: "image/png" }),
      new File([new Uint8Array(2 * 1024 * 1024 + 1)], "x.png", {
        type: "image/png",
      }),
    ]) {
      expect(await updateImage(imageForm("logo", file))).toMatchObject({
        ok: false,
      });
    }
    expect(await updateImage(imageForm("lain"))).toMatchObject({ ok: false });
    expect(await readImage("../../package.json")).toBeNull();
  });
});
