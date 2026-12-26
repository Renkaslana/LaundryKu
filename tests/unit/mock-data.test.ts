import { beforeEach, describe, expect, expectTypeOf, it } from "vitest";
import {
  changeOrderStatus,
  createOrder,
  getOrder,
  getOrders,
  recordPayment,
} from "@/data/orders";
import { getCustomers } from "@/data/customers";
import { getDashboard } from "@/data/dashboard";
import { resetMock } from "@/data/mock/store";
import { getServices } from "@/data/services";
import type * as Db from "@/generated/prisma/enums";
import { paymentStatusFor } from "@/lib/payment";
import type * as T from "@/types";

const now = new Date("2026-12-26T05:00:00Z");
beforeEach(() => resetMock(now));

it("enum di src/types sama dengan database", () => {
  expectTypeOf<T.OrderStatus>().toEqualTypeOf<Db.OrderStatus>();
  expectTypeOf<T.PaymentStatus>().toEqualTypeOf<Db.PaymentStatus>();
  expectTypeOf<T.PaymentMethod>().toEqualTypeOf<Db.PaymentMethod>();
  expectTypeOf<T.ServiceUnit>().toEqualTypeOf<Db.ServiceUnit>();
  expectTypeOf<T.UserRole>().toEqualTypeOf<Db.UserRole>();
  expectTypeOf<T.LaundryStatus>().toEqualTypeOf<Db.LaundryStatus>();
  expectTypeOf<T.SubscriptionStatus>().toEqualTypeOf<Db.SubscriptionStatus>();
  expectTypeOf<T.SubscriptionPaymentStatus>().toEqualTypeOf<Db.SubscriptionPaymentStatus>();
  expectTypeOf<T.WaProvider>().toEqualTypeOf<Db.WaProvider>();
  expectTypeOf<T.WaDeviceStatus>().toEqualTypeOf<Db.WaDeviceStatus>();
  expectTypeOf<T.MessageEvent>().toEqualTypeOf<Db.MessageEvent>();
  expectTypeOf<T.NotificationEvent>().toEqualTypeOf<Db.NotificationEvent>();
  expectTypeOf<T.NotificationStatus>().toEqualTypeOf<Db.NotificationStatus>();
});

describe("isi data mock (§21.2)", () => {
  it("5 layanan, 20 pelanggan, 60 order dalam 30 hari", async () => {
    expect(await getServices()).toHaveLength(5);
    expect(await getCustomers()).toHaveLength(20);
    const orders = await getOrders();
    expect(orders).toHaveLength(60);
    const oldest = orders.at(-1)!.createdAt.getTime();
    expect(now.getTime() - oldest).toBeLessThanOrEqual(30 * 86_400_000);
    expect(orders.every((o) => o.createdAt < now)).toBe(true);
    expect(new Set(orders.map((o) => o.code)).size).toBe(60);
    expect(new Set(orders.map((o) => o.status)).size).toBe(6);
    expect(new Set(orders.map((o) => o.paymentStatus)).size).toBe(3);
  });

  it("jumlah uang dan status bayar konsisten", async () => {
    for (const o of await getOrders()) {
      expect(o.items.reduce((s, i) => s + i.subtotal, 0)).toBe(o.subtotal);
      expect(o.total).toBe(o.subtotal - o.discount);
      expect(o.payments.reduce((s, p) => s + p.amount, 0)).toBe(o.paidAmount);
      expect(o.paymentStatus).toBe(paymentStatusFor(o.total, o.paidAmount));
      expect(o.statusLogs.at(-1)!.toStatus).toBe(o.status);
    }
  });
});

it("order sampai lunas dan diambil bisa dijalankan", async () => {
  const created = await createOrder({
    customerId: "1",
    items: [{ serviceId: "1", qty: "3,5" }],
    discountType: "amount",
    discountValue: "",
    notes: "",
  });
  if (!created.ok) throw new Error(created.error);
  const id = created.id!;
  expect(await getOrder(id)).toMatchObject({
    total: 24_500,
    status: "received",
    paymentStatus: "unpaid",
  });
  const before = (await getDashboard(new Date())).revenue.today;
  const pay = (amount: string) =>
    recordPayment(id, { amount, method: "cash", cashReceived: "" });
  expect((await pay("10000")).ok).toBe(true);
  expect((await getOrder(id))!.paymentStatus).toBe("partial");
  expect((await pay("20000")).ok).toBe(false);
  expect((await pay("14500")).ok).toBe(true);
  expect((await getOrder(id))!.paymentStatus).toBe("paid");
  expect((await getDashboard(new Date())).revenue.today - before).toBe(24_500);
  for (const status of ["washing", "done", "picked_up"] as const) {
    expect(await changeOrderStatus([id], status)).toEqual({ ok: true });
  }
  expect((await getOrder(id))!.status).toBe("picked_up");
});

it("hasil baca adalah salinan, jadi komponen tidak bisa mengubah data langsung", async () => {
  const order = (await getOrder("1"))!;
  order.total = 0;
  expect((await getOrder("1"))!.total).not.toBe(0);
});
