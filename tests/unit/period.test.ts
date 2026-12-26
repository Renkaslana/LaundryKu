import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  monthStart,
  periodRange,
  presetPeriods,
  wibDay,
  wibMidnight,
  weekStart,
} from "@/lib/period";
import { cashierSchema } from "@/lib/schemas";
import { cashierLimit, hasFeature } from "@/server/plan";

describe("periode WIB", () => {
  it("hari berganti pukul 00.00 WIB, bukan UTC", () => {
    expect(wibDay(new Date("2026-12-25T16:59:59.999Z"))).toBe("2026-12-25");
    expect(wibDay(new Date("2026-12-25T17:00:00Z"))).toBe("2026-12-26");
    expect(periodRange({ from: "2026-12-26", to: "2026-12-26" })).toEqual({
      gte: new Date("2026-12-25T17:00:00Z"),
      lt: new Date("2026-12-26T17:00:00Z"),
    });
  });

  it("menolak tanggal yang tidak ada", () => {
    for (const day of ["", "2026-02-30", "2026-13-01", "26-12-2026", "x"]) {
      expect(wibMidnight(day)).toBeUndefined();
    }
  });

  it("minggu mulai Senin, melewati batas bulan dan tahun", () => {
    expect(weekStart("2026-12-28")).toBe("2026-12-28"); // Senin
    expect(weekStart("2027-01-03")).toBe("2026-12-28"); // Minggu
    expect(monthStart("2026-12-26")).toBe("2026-12-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-26", "2027-01-01")).toBe(6);
    expect(presetPeriods("2027-01-15").at(-1)).toMatchObject({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });
});

describe("hak paket", () => {
  const basic = { features: { export: false }, maxCashiers: 2 };
  const pro = { features: { export: true }, maxCashiers: null };
  it("masa coba mendapat semua, yang habis tidak", () => {
    expect(hasFeature({ status: "trial", plan: basic }, "export")).toBe(true);
    expect(hasFeature({ status: "active", plan: basic }, "export")).toBe(false);
    expect(hasFeature({ status: "active", plan: pro }, "export")).toBe(true);
    expect(hasFeature({ status: "grace", plan: pro }, "export")).toBe(true);
    expect(hasFeature({ status: "expired", plan: pro }, "export")).toBe(false);
    expect(hasFeature(null, "export")).toBe(false);
  });
  it("batas kasir", () => {
    expect(cashierLimit({ status: "trial", plan: basic })).toBeNull();
    expect(cashierLimit({ status: "active", plan: basic })).toBe(2);
    expect(cashierLimit({ status: "active", plan: pro })).toBeNull();
    expect(cashierLimit(null)).toBe(0);
  });
});

describe("isian kasir", () => {
  const base = { name: "Dimas", phone: "", email: "", password: "rahasia-123" };
  const issue = (input: object) =>
    cashierSchema.safeParse({ ...base, ...input }).error?.issues[0];
  it("nomor atau email, minimal satu, dengan pesan yang jelas", () => {
    expect(issue({})?.message).toBe("Isi nomor WhatsApp atau email");
    expect(issue({ email: "salah" })?.message).toBe("Email tidak valid");
    expect(issue({ phone: "12" })?.message).toContain("Nomor WhatsApp");
    const once = cashierSchema.parse({ ...base, phone: "0812 3456 7890" });
    expect(once.phone).toBe("6281234567890");
    expect(cashierSchema.parse(once)).toEqual(once);
  });
});
