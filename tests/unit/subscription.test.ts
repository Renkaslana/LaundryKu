import { describe, expect, it } from "vitest";
import {
  laundriesHref,
  laundryState,
  parseLaundryFilters,
} from "@/lib/laundry-list";
import {
  effectiveStatus,
  extendedEnd,
  isReadOnlyStatus,
  planChanges,
  renewedEnd,
  subscriptionPrice,
} from "@/lib/subscription";
import { hasFeature } from "@/server/plan";
import { reminderFor } from "@/server/services/subscription";

const DAY = 86_400_000;
const now = new Date("2027-01-10T05:00:00Z");
const inDays = (n: number) => new Date(now.getTime() + n * DAY);

describe("effectiveStatus", () => {
  it.each([
    ["trial", 1, "trial"],
    ["active", 1, "active"],
    ["active", 0, "grace"],
    ["trial", -2.99, "grace"],
    ["active", -3, "expired"],
    // Kolom status tertinggal karena worker mati, atau baru diperpanjang.
    ["grace", -5, "expired"],
    ["expired", 5, "active"],
    ["cancelled", 5, "cancelled"],
  ] as const)("%s, sisa %s hari = %s", (status, days, expected) => {
    expect(effectiveStatus({ status, endsAt: inDays(days) }, now)).toBe(
      expected,
    );
  });

  it("hanya habis dan dihentikan yang baca saja", () => {
    expect(isReadOnlyStatus("grace")).toBe(false);
    expect(isReadOnlyStatus("expired")).toBe(true);
    expect(isReadOnlyStatus("cancelled")).toBe(true);
    expect(isReadOnlyStatus(undefined)).toBe(true);
  });

  it("fitur Pro tertutup saat langganan habis", () => {
    const plan = { features: { export: true } };
    expect(hasFeature({ status: "grace", plan }, "export")).toBe(true);
    expect(hasFeature({ status: "expired", plan }, "export")).toBe(false);
  });
});

describe("perpanjangan", () => {
  const renew = (
    status: "trial" | "active",
    left: number,
    oldPrice: number,
    newPrice: number,
    months = 1,
  ) =>
    (renewedEnd({
      status,
      endsAt: inDays(left),
      oldPrice,
      newPrice,
      months,
      now,
    }).getTime() -
      now.getTime()) /
    DAY;

  it("sisa hari ditambahkan, yang sudah lewat dihitung dari hari ini", () => {
    expect(renew("active", 5, 50000, 50000)).toBe(35);
    expect(renew("active", -20, 50000, 50000)).toBe(30);
    expect(renew("trial", 10, 100000, 50000)).toBe(40);
  });

  it("pindah paket mengonversi sisa hari menurut harga", () => {
    expect(renew("active", 20, 50000, 100000)).toBe(40);
    expect(renew("active", 20, 100000, 50000)).toBe(70);
  });

  it("setahun membayar 10 bulan dan berlaku 365 hari", () => {
    expect(subscriptionPrice(50000, 12)).toBe(500000);
    expect(subscriptionPrice(50000, 6)).toBe(300000);
    expect(renew("active", 0, 50000, 50000, 12)).toBe(365);
  });
});

it("pengingat H-7, H-3, H-0", () => {
  expect([8, 7, 5, 3, 1, 0, -1].map(reminderFor)).toEqual([
    undefined,
    7,
    7,
    3,
    3,
    0,
    undefined,
  ]);
});

describe("extendedEnd", () => {
  it("menambah dari tanggal berakhir, atau dari sekarang jika sudah lewat", () => {
    const from = (status: "trial" | "active" | "expired", days: number) =>
      extendedEnd({ status, endsAt: inDays(days) }, 30, now);
    expect(from("trial", 5)).toEqual(inDays(35));
    expect(from("active", 5)).toEqual(inDays(35));
    expect(from("active", -1)).toEqual(inDays(30)); // masa tenggang
    expect(from("expired", -40)).toEqual(inDays(30));
  });
});

describe("planChanges", () => {
  const plan = {
    priceMonthly: "100000",
    maxCashiers: "",
    isActive: true,
    features: { fullReports: true, export: true, autoReminders: true },
  };
  it("hanya yang berubah", () => {
    expect(planChanges(plan, { ...plan })).toEqual({});
    expect(
      planChanges(plan, { ...plan, priceMonthly: "10000", maxCashiers: "3" }),
    ).toEqual({
      "Harga per bulan": { from: "Rp100.000", to: "Rp10.000" },
      "Batas kasir aktif": { from: "tidak terbatas", to: "3" },
    });
  });
});

describe("daftar laundry admin", () => {
  const base = { suspended: false, verified: true, paid: false } as const;
  it.each([
    [{ ...base, status: "trial" }, "trial"],
    [{ ...base, status: "active" }, "active"],
    // Masa tenggang masih bisa dipakai, jadi ikut keadaan sebelumnya.
    [{ ...base, status: "grace" }, "trial"],
    [{ ...base, status: "grace", paid: true }, "active"],
    [{ ...base, status: "expired", paid: true }, "expired"],
    [{ ...base, status: undefined }, "expired"],
    [{ ...base, status: "trial", verified: false }, "unverified"],
    [{ ...base, status: "active", suspended: true }, "suspended"],
  ] as const)("%o = %s", (laundry, expected) => {
    expect(laundryState(laundry)).toBe(expected);
  });

  it("filter dari alamat dibaca kembali sama, nilai aneh diabaikan", () => {
    const filters = { q: "a&b", view: "trial", sort: "ends" } as const;
    const url = new URL(laundriesHref(filters, 2), "http://x");
    expect(parseLaundryFilters(Object.fromEntries(url.searchParams))).toEqual(
      filters,
    );
    expect(
      parseLaundryFilters({ status: "toString", sort: ["ends"], q: 1 }),
    ).toEqual({ q: "", view: "", sort: "" });
  });
});
