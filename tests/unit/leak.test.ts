import { expect, test } from "vitest";
import { LEAK, monthlyLeak } from "@/lib/leak";

test("contoh di PRD: selisih Rp20.000 per hari menjadi Rp600.000 sebulan", () => {
  expect(monthlyLeak(20_000, 50_000)).toEqual({ loss: 600_000, months: 12 });
  expect(LEAK.initial).toBe(20_000);
});

test("bulan dibulatkan ke bawah dan harga nol tidak membagi dengan nol", () => {
  expect(monthlyLeak(5_000, 100_000).months).toBe(1);
  expect(monthlyLeak(5_000, 0).months).toBe(0);
});
