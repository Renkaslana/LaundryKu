import { describe, expect, it } from "vitest";
import { maskName } from "@/lib/mask";
import { buildTimeline } from "@/lib/order-status";
import { paymentStatusFor } from "@/lib/payment";
import { paymentSchema } from "@/lib/schemas";

it.each([
  [24500, 0, "unpaid"],
  [24500, 1, "partial"],
  [24500, 24499, "partial"],
  [24500, 24500, "paid"],
  [0, 0, "paid"], // diskon 100%
] as const)("total %i dibayar %i = %s", (total, paid, status) =>
  expect(paymentStatusFor(total, paid)).toBe(status),
);

it.each([
  ["Rina Wulandari", "Ri***"],
  ["  Budi", "Bu***"],
  ["Al", "A***"],
  ["", "***"],
])("nama %j disamarkan menjadi %s", (name, masked) =>
  expect(maskName(name)).toBe(masked),
);

describe("skema pembayaran", () => {
  const parse = (over: object) =>
    paymentSchema.safeParse({
      amount: "24.500",
      method: "cash",
      cashReceived: "",
      ...over,
    });
  it("menormalkan angka dan aman divalidasi dua kali", () => {
    const once = parse({ cashReceived: "50.000" });
    expect(once.data).toEqual({
      amount: "24500",
      method: "cash",
      cashReceived: "50000",
    });
    expect(paymentSchema.parse(once.data)).toEqual(once.data);
  });
  it("uang tunai tidak boleh kurang; metode lain mengabaikannya", () => {
    expect(parse({ cashReceived: "20000" }).success).toBe(false);
    expect(parse({ cashReceived: "20000", method: "qris" }).success).toBe(true);
  });
  it.each([
    { amount: "0" },
    { amount: "-5" },
    { amount: "1,5" },
    { method: "kartu" },
    { cashReceived: "abc" },
  ])("menolak %j", (over) => expect(parse(over).success).toBe(false));
});

describe("timeline pelanggan", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 26, 0, minute));
  const log = (
    toStatus: "received" | "washing" | "ironing" | "done",
    minute: number,
  ) => ({
    toStatus,
    createdAt: at(minute),
  });
  it("setrika yang dilewati tidak tampil", () => {
    const steps = buildTimeline("done", [
      log("received", 0),
      log("washing", 1),
      log("done", 2),
    ]);
    expect(steps.map((s) => [s.status, s.state])).toEqual([
      ["received", "done"],
      ["washing", "done"],
      ["done", "current"],
      ["picked_up", "upcoming"],
    ]);
  });
  it("koreksi mundur menghapus waktu langkah berikutnya", () => {
    const steps = buildTimeline("washing", [
      log("received", 0),
      log("washing", 1),
      log("done", 2),
      log("washing", 3),
    ]);
    expect(steps.map((s) => s.at)).toEqual([at(0), at(3), null, null, null]);
  });
  it("order batal tidak punya timeline", () => {
    expect(buildTimeline("cancelled", [log("received", 0)])).toEqual([]);
  });
});
