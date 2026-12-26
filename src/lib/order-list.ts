import { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { EDITABLE_STATUSES, STATUS_LABELS } from "./order-status";
import { wibMidnight } from "./period";

/** Kelompok status di daftar order. "" adalah tampilan awal. */
export const ORDER_VIEWS = {
  "": { label: "Berjalan", statuses: [...EDITABLE_STATUSES, "done"] },
  received: { label: STATUS_LABELS.received, statuses: ["received"] },
  washing: { label: STATUS_LABELS.washing, statuses: ["washing"] },
  ironing: { label: STATUS_LABELS.ironing, statuses: ["ironing"] },
  done: { label: STATUS_LABELS.done, statuses: ["done"] },
  history: { label: "Riwayat", statuses: ["picked_up", "cancelled"] },
  picked_up: { label: STATUS_LABELS.picked_up, statuses: ["picked_up"] },
  cancelled: { label: STATUS_LABELS.cancelled, statuses: ["cancelled"] },
  all: { label: "Semua", statuses: Object.values(OrderStatus) },
} as const satisfies Record<string, { label: string; statuses: OrderStatus[] }>;

export type OrderView = keyof typeof ORDER_VIEWS;

export const ORDER_TABS = [
  "",
  "received",
  "washing",
  "ironing",
  "done",
  "history",
] as const satisfies OrderView[];

export type OrderFilters = {
  q: string;
  status: OrderView;
  pay: PaymentStatus | "";
  from: string;
  to: string;
  /** "1" = hanya yang lewat estimasi. */
  late: "" | "1";
};

export const NO_FILTERS: OrderFilters = {
  q: "",
  status: "",
  pay: "",
  from: "",
  to: "",
  late: "",
};

/** Isi alamat halaman yang tidak dikenal diabaikan. */
export function parseOrderFilters(
  params: Record<string, string | string[] | undefined>,
): OrderFilters {
  const param = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  };
  const status = param("status");
  return {
    q: param("q"),
    status: Object.hasOwn(ORDER_VIEWS, status) ? (status as OrderView) : "",
    pay: Object.values(PaymentStatus).find((s) => s === param("pay")) ?? "",
    from: wibMidnight(param("from")) ? param("from") : "",
    to: wibMidnight(param("to")) ? param("to") : "",
    late: param("late") === "1" ? "1" : "",
  };
}

export function ordersHref(filters: OrderFilters, page = 1, order?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set("page", String(page));
  if (order) params.set("order", order);
  return params.size ? `/app/orders?${params}` : "/app/orders";
}
