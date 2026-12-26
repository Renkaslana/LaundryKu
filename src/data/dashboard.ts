import { addDays, monthStart, wibDay, weekStart } from "@/lib/period";
import { mockStore } from "./mock/store";

const CHART_DAYS = 30;

/** Angka dasbor (F9). Omzet = uang diterima, bukan nilai order. */
export async function getDashboard(now = new Date()) {
  const { orders } = mockStore();
  const payments = orders.flatMap((o) => o.payments);
  const today = wibDay(now);
  const since = (day: string) =>
    payments
      .filter((p) => wibDay(p.paidAt) >= day)
      .reduce((sum, p) => sum + p.amount, 0);
  const active = orders.filter((o) => o.status !== "cancelled");
  const unpaid = active.filter((o) => o.paymentStatus !== "paid");
  return {
    revenue: {
      today: since(today),
      week: since(weekStart(today)),
      month: since(monthStart(today)),
    },
    ordersToday: active.filter((o) => wibDay(o.createdAt) === today).length,
    inProgress: active.filter((o) =>
      ["received", "washing", "ironing"].includes(o.status),
    ).length,
    readyForPickup: active.filter((o) => o.status === "done").length,
    receivable: {
      count: unpaid.length,
      amount: unpaid.reduce((sum, o) => sum + o.total - o.paidAmount, 0),
    },
    chart: Array.from({ length: CHART_DAYS }, (_, i) => {
      const day = addDays(today, i - CHART_DAYS + 1);
      return {
        day,
        amount: payments
          .filter((p) => wibDay(p.paidAt) === day)
          .reduce((sum, p) => sum + p.amount, 0),
      };
    }),
  };
}
