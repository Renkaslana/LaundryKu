import { describe, expect, it } from "vitest";
import {
  effectiveStatus,
  isReadOnlyStatus,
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
