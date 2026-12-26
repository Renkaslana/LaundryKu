import { describe, expect, it } from "vitest";
import {
  billableQty,
  calculateOrder,
  fromHundredths,
  parseDiscount,
  type PricedService,
  toHundredths,
} from "@/lib/order-calc";
import { canChangeStatus, STATUS_FLOW } from "@/lib/order-status";
import { orderSchema } from "@/lib/schemas";

const kiloan: PricedService = { unit: "kg", price: 7000, minQty: 0 };
const bedCover: PricedService = { unit: "pcs", price: 25000, minQty: 0 };
const none = { type: "amount", amount: 0 } as const;

describe("jumlah", () => {
  it.each([
    ["3,5", 350],
    ["3.5", 350],
    ["2", 200],
    ["0,05", 5],
    ["12.34", 1234],
  ])("%s = %i perseratus", (text, value) =>
    expect(toHundredths(text)).toBe(value),
  );
  it.each([
    [350, "3.5"],
    [200, "2"],
    [1000, "10"],
    [10000, "100"],
    [5, "0.05"],
    [1234, "12.34"],
  ])("%i ditulis %s", (value, text) =>
    expect(fromHundredths(value)).toBe(text),
  );
});

describe("berat yang ditagih", () => {
  it.each([
    [344, 10, 340],
    [345, 10, 350],
    [320, 50, 300],
    [325, 50, 350],
    [349, 100, 300],
    [350, 100, 400],
    [4, 10, 10], // tidak pernah dibulatkan menjadi nol
  ])("%i dengan pembulatan %i menjadi %i", (qty, rounding, expected) =>
    expect(billableQty(qty, kiloan, rounding)).toBe(expected),
  );
  it("minimal order dipakai jika kurang, dan satuan lain tidak dibulatkan", () => {
    expect(billableQty(120, { unit: "kg", minQty: 200 }, 10)).toBe(200);
    expect(billableQty(100, { unit: "pcs", minQty: 0 }, 50)).toBe(100);
    expect(billableQty(125, { unit: "meter", minQty: 0 }, 50)).toBe(125);
  });
});

describe("total order", () => {
  it("3,5 kg x Rp7.000 = Rp24.500 (kriteria F5)", () => {
    expect(calculateOrder([{ service: kiloan, qty: 350 }], none, 10)).toEqual({
      items: [{ qty: 350, subtotal: 24500 }],
      subtotal: 24500,
      discount: 0,
      total: 24500,
    });
  });
  it("beberapa layanan dengan diskon nominal dan persen", () => {
    const lines = [
      { service: kiloan, qty: 350 },
      { service: bedCover, qty: 200 },
    ];
    expect(
      calculateOrder(lines, { type: "amount", amount: 4500 }, 10),
    ).toMatchObject({
      subtotal: 74500,
      discount: 4500,
      total: 70000,
    });
    expect(
      calculateOrder(lines, { type: "percent", hundredths: 1250 }, 10),
    ).toMatchObject({
      discount: 9313, // 9.312,5 dibulatkan
      total: 65187,
    });
  });
  it("tidak punya galat desimal", () => {
    // Dengan float: 1.1 * 3 = 3.3000000000000003
    const service = { ...kiloan, price: 3 };
    expect(calculateOrder([{ service, qty: 110 }], none, 10).total).toBe(3);
    const big = { ...kiloan, price: 999_999_999 };
    expect(calculateOrder([{ service: big, qty: 999 }], none, 1).total).toBe(
      9_989_999_990,
    );
  });
});

describe("diskon", () => {
  it("membaca isian", () => {
    expect(parseDiscount("amount", "5.000")).toEqual({
      type: "amount",
      amount: 5000,
    });
    expect(parseDiscount("amount", "")).toEqual({ type: "amount", amount: 0 });
    expect(parseDiscount("percent", "12,5")).toEqual({
      type: "percent",
      hundredths: 1250,
    });
    expect(parseDiscount("percent", "100")).toEqual({
      type: "percent",
      hundredths: 10000,
    });
  });
  it.each([
    ["amount", "-1"],
    ["amount", "5,5"],
    ["percent", "101"],
    ["percent", "abc"],
    ["percent", "-5"],
  ] as const)("menolak %s %s", (type, value) =>
    expect(parseDiscount(type, value)).toBeNull(),
  );
});

describe("status", () => {
  it("kasir hanya maju satu langkah, setrika boleh dilewati", () => {
    const allowed = STATUS_FLOW.flatMap((from) =>
      STATUS_FLOW.filter((to) => canChangeStatus(from, to, false)).map(
        (to) => `${from}>${to}`,
      ),
    );
    expect(allowed).toEqual([
      "received>washing",
      "washing>ironing",
      "washing>done",
      "ironing>done",
      "done>picked_up",
    ]);
  });
  it("owner boleh mengoreksi, tapi tidak lewat atau dari dibatalkan", () => {
    expect(canChangeStatus("picked_up", "washing", true)).toBe(true);
    expect(canChangeStatus("done", "done", true)).toBe(false);
    expect(canChangeStatus("cancelled", "received", true)).toBe(false);
    expect(canChangeStatus("received", "cancelled", true)).toBe(false);
  });
});

it("skema order menolak layanan dobel, kosong, dan jumlah nol", () => {
  const base = {
    customerId: "1",
    discountType: "amount",
    discountValue: "",
    notes: "",
  };
  const ok = (items: object[]) =>
    orderSchema.safeParse({ ...base, items }).success;
  expect(ok([{ serviceId: "1", qty: "3,5" }])).toBe(true);
  expect(ok([])).toBe(false);
  expect(ok([{ serviceId: "1", qty: "0" }])).toBe(false);
  expect(
    ok([
      { serviceId: "1", qty: "1" },
      { serviceId: "1", qty: "2" },
    ]),
  ).toBe(false);
});
