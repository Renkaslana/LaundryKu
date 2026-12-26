import { calculateOrder, fromHundredths, toHundredths } from "@/lib/order-calc";
import { STATUS_FLOW } from "@/lib/order-status";
import { paymentStatusFor } from "@/lib/payment";
import { wibDay } from "@/lib/period";
import type {
  Customer,
  OrderDetail,
  OrderStatus,
  Payment,
  PaymentMethod,
  Service,
} from "@/types";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const COUNT = 60;

/** Acak tetapi selalu sama, supaya tampilan tidak berubah tiap dimuat. */
function createRandom(seed: number) {
  let state = seed;
  return (max: number) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % max;
  };
}

/** 60 order selama 30 hari terakhir. Yang lama sudah diambil, yang baru masih diproses. */
export function mockOrders(
  now: Date,
  services: Service[],
  customers: Customer[],
): OrderDetail[] {
  const random = createRandom(11);
  const orders: OrderDetail[] = [];
  const sequences = new Map<string, number>();
  let paymentId = 0;
  let logId = 0;

  for (let i = 0; i < COUNT; i++) {
    const id = String(i + 1);
    // Dua order per hari; yang terakhir beberapa jam lalu.
    const createdAt = new Date(
      now.getTime() -
        ((COUNT - 1 - i) / 2) * DAY -
        HOUR / 2 -
        random(3) * (HOUR / 2),
    );
    const month = wibDay(createdAt).slice(2, 7).replace("-", "");
    const sequence = (sequences.get(month) ?? 0) + 1;
    sequences.set(month, sequence);

    const picked = [services[random(services.length)]!];
    if (random(4) === 0) {
      const extra = services[random(services.length)]!;
      if (!picked.includes(extra)) picked.push(extra);
    }
    const priced = calculateOrder(
      picked.map((service) => ({
        service: { ...service, minQty: toHundredths(service.minQty) },
        qty:
          service.unit === "kg" ? 200 + random(60) * 10 : (1 + random(2)) * 100,
      })),
      { type: "amount", amount: random(12) === 0 ? 2_000 : 0 },
      10,
    );

    const age = (now.getTime() - createdAt.getTime()) / DAY;
    let status: OrderStatus;
    if (i === 20 || i === 41) status = "cancelled";
    else if (age > 5) status = i % 17 === 0 ? "done" : "picked_up";
    else if (age > 3) status = "done";
    else if (age > 2) status = "ironing";
    else if (age > 1) status = "washing";
    else status = "received";

    const createdById = String(1 + random(3));
    const step = STATUS_FLOW.findIndex((s) => s === status);
    const path: OrderStatus[] =
      status === "cancelled"
        ? ["received", "cancelled"]
        : STATUS_FLOW.slice(0, step + 1);
    const gap = Math.min(12 * HOUR, (age * DAY) / path.length);
    const statusLogs = path.map((toStatus, n) => ({
      id: String(++logId),
      orderId: id,
      fromStatus: path[n - 1] ?? null,
      toStatus,
      changedById: createdById,
      createdAt: new Date(createdAt.getTime() + n * gap),
    }));
    const timeOf = (s: OrderStatus) =>
      statusLogs.find((log) => log.toStatus === s)?.createdAt ?? null;

    const payments: Payment[] = [];
    const pay = (amount: number, paidAt: Date) => {
      const method = (["cash", "qris", "cash", "transfer"] as PaymentMethod[])[
        random(4)
      ]!;
      const cashReceived =
        method === "cash" ? Math.ceil(amount / 10_000) * 10_000 : null;
      payments.push({
        id: String(++paymentId),
        laundryId: "1",
        orderId: id,
        amount,
        method,
        cashReceived,
        change: cashReceived === null ? null : cashReceived - amount,
        proofPath: null,
        receivedById: createdById,
        paidAt,
      });
    };
    if (status === "picked_up") {
      // Sesekali diambil tapi belum lunas, supaya piutang ada isinya.
      if (i % 13 !== 0) pay(priced.total, timeOf("picked_up")!);
    } else if (status !== "cancelled" && random(3) === 0) {
      pay(Math.floor(priced.total / 2_000) * 1_000, createdAt);
    }
    const paidAmount = payments.reduce((sum, p) => sum + p.amount, 0);
    const customer = customers[random(customers.length)]!;

    orders.push({
      id,
      laundryId: "1",
      customerId: customer.id,
      code: `LD-${month}-${String(sequence).padStart(4, "0")}`,
      publicToken: `mock${id.padStart(8, "0")}`,
      status,
      paymentStatus: paymentStatusFor(priced.total, paidAmount),
      subtotal: priced.subtotal,
      discount: priced.discount,
      total: priced.total,
      paidAmount,
      notes: i % 11 === 0 ? "Luntur, pisahkan" : null,
      estimatedDoneAt: new Date(
        createdAt.getTime() +
          Math.max(...picked.map((s) => s.durationHours)) * HOUR,
      ),
      doneAt: timeOf("done"),
      pickedUpAt: timeOf("picked_up"),
      cancelledAt: timeOf("cancelled"),
      cancelReason: status === "cancelled" ? "Pelanggan batal mencuci" : null,
      reminderCount: 0,
      createdById,
      createdAt,
      customer,
      items: picked.map((service, n) => ({
        id: `${id}-${n + 1}`,
        orderId: id,
        serviceId: service.id,
        serviceName: service.name,
        unit: service.unit,
        qty: fromHundredths(priced.items[n]!.qty),
        price: service.price,
        subtotal: priced.items[n]!.subtotal,
      })),
      payments,
      statusLogs,
    });
  }
  return orders;
}
