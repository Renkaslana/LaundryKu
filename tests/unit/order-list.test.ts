import { describe, expect, it } from "vitest";
import { ordersHref, parseOrderFilters } from "@/lib/order-list";
import { orderSteps } from "@/lib/order-status";
import { estimateText, formatWhen, orderTiming } from "@/lib/order-timing";
import { cashOptions } from "@/lib/payment";

const now = new Date("2026-12-26T10:00:00+07:00");
const order = {
  status: "ironing" as const,
  createdAt: new Date("2026-12-23T08:00:00+07:00"),
  estimatedDoneAt: new Date("2026-12-26T18:54:00+07:00"),
  doneAt: null,
  pickedUpAt: null,
  cancelledAt: null,
};

describe("waktu di daftar order", () => {
  it("hari ini dan besok menurut WIB", () => {
    expect(formatWhen(order.estimatedDoneAt, now)).toBe("Hari ini, 18.54");
    expect(formatWhen(new Date("2026-12-27T00:30:00+07:00"), now)).toBe(
      "Besok, 00.30",
    );
    expect(formatWhen(new Date("2026-12-28T08:41:00+07:00"), now)).toBe(
      "28 Des, 08.41",
    );
  });

  it("menandai yang lewat hanya selama masih dikerjakan", () => {
    const passed = new Date("2026-12-25T12:53:00+07:00");
    expect(orderTiming({ ...order, estimatedDoneAt: passed }, now)).toEqual({
      text: "Lewat 25 Des, 12.53",
      late: true,
    });
    expect(
      orderTiming(
        {
          ...order,
          status: "done",
          estimatedDoneAt: passed,
          doneAt: new Date("2026-12-21T12:00:00+07:00"),
        },
        now,
      ),
    ).toEqual({ text: "Siap sejak 21 Des", late: false });
  });

  it("estimasi di form memakai lama jika di bawah sehari", () => {
    expect(estimateText(now.getTime(), 6)).toBe("Selesai dalam 6 jam");
    expect(estimateText(now.getTime(), 48)).toBe("Selesai Senin, 28 Des");
  });
});

describe("tindakan utama", () => {
  it("cucian siap dan belum lunas dibayar dulu", () => {
    expect(orderSteps("received", true)).toEqual(["washing", "pay"]);
    expect(orderSteps("washing", true)).toEqual(["ironing", "done", "pay"]);
    expect(orderSteps("done", true)).toEqual(["pay", "picked_up"]);
    expect(orderSteps("done", false)).toEqual(["picked_up"]);
    expect(orderSteps("picked_up", true)).toEqual(["pay"]);
    expect(orderSteps("picked_up", false)).toEqual([]);
    expect(orderSteps("cancelled", true)).toEqual([]);
  });
});

describe("filter di alamat", () => {
  it("mengabaikan isi yang tidak dikenal dan bolak-balik sama", () => {
    expect(
      parseOrderFilters({
        status: "constructor",
        pay: "x",
        from: "2026-02-31",
      }),
    ).toMatchObject({ status: "", pay: "", from: "" });
    const filters = parseOrderFilters({
      q: " rina ",
      status: "history",
      pay: "partial",
      late: "1",
    });
    expect(ordersHref(filters, 2, "9")).toBe(
      "/app/orders?q=rina&status=history&pay=partial&late=1&page=2&order=9",
    );
  });
});

it("uang yang biasa disodorkan", () => {
  expect(cashOptions(24_500)).toEqual([30_000, 50_000]);
  expect(cashOptions(50_000)).toEqual([100_000]);
  expect(cashOptions(120_000)).toEqual([150_000, 200_000]);
  expect(cashOptions(0)).toEqual([]);
});
