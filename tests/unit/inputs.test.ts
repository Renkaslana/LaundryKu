import { describe, expect, it } from "vitest";
import { caretAfterDigits, groupDigits, moneyDigits } from "@/lib/money-input";
import { stepQty } from "@/lib/qty";

describe("tombol − dan + jumlah", () => {
  it("menambah tanpa galat desimal dan memakai koma", () => {
    expect(stepQty("", 100)).toBe("1");
    expect(stepQty("3,5", 100)).toBe("4,5");
    expect(stepQty("0.1", 10)).toBe("0,2");
    expect(stepQty("2,9", 10)).toBe("3");
    expect(stepQty("10", 0)).toBe("10");
  });

  it("nol atau kurang menjadi kosong", () => {
    expect(stepQty("1", -100)).toBe("");
    expect(stepQty("0,5", -100)).toBe("");
  });

  it("isian yang tidak sah dihitung nol, dan tidak melewati batas", () => {
    expect(stepQty("abc", 100)).toBe("1");
    expect(stepQty("9999", 100)).toBe("9999,99");
  });
});

describe("isian rupiah", () => {
  it("hanya menyimpan angka", () => {
    expect(moneyDigits("Rp15.000")).toBe("15000");
    expect(moneyDigits("007")).toBe("7");
    expect(moneyDigits("0")).toBe("0");
    expect(moneyDigits("")).toBe("");
    expect(moneyDigits("123456789012")).toBe("1234567890");
  });

  it("memberi titik ribuan dan menjaga letak kursor", () => {
    expect(groupDigits("1500000")).toBe("1.500.000");
    expect(groupDigits("")).toBe("");
    expect(caretAfterDigits("1.500.000", 2)).toBe(3);
    expect(caretAfterDigits("1.500", 0)).toBe(0);
    expect(caretAfterDigits("1.500", 9)).toBe(5);
  });
});
