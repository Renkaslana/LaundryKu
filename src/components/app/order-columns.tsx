import type { Column } from "@/components/ui/data-list";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PaymentText } from "./payment-text";
import { StatusBadge } from "./status-badge";

export type OrderRow = {
  id: string;
  code: string;
  customerName: string;
  summary: string;
  total: string;
  /** Sisa tagihan, rupiah bulat. */
  remaining: number;
  waOptOut: boolean;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** Mis. "Hari ini, 18.54" atau "Siap sejak 21 Des" */
  timing: { text: string; late: boolean };
};

/** Kolom order yang sama di daftar Order dan antrean Beranda. */
export const ORDER_COLUMNS: Column<OrderRow>[] = [
  {
    key: "pelanggan",
    header: "Pelanggan",
    card: "title",
    cell: (order) => (
      <>
        <span className="block break-words">{order.customerName}</span>
        <span className="text-muted-foreground block text-sm font-normal whitespace-nowrap">
          {order.code}
        </span>
      </>
    ),
  },
  {
    key: "cucian",
    header: "Cucian",
    card: "detail",
    cell: (order) => <span className="line-clamp-2">{order.summary}</span>,
  },
  {
    key: "waktu",
    header: "Waktu",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: ({ timing }) => (
      <span className={cn(timing.late && "text-destructive font-semibold")}>
        {timing.text}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    card: "side",
    cell: (order) => <StatusBadge status={order.status} />,
  },
  {
    key: "total",
    header: "Total",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: (order) => (
      <span className="flex flex-col items-end">
        <span className="font-semibold">{formatRupiah(order.total)}</span>
        {order.status !== "cancelled" && (
          <PaymentText
            status={order.paymentStatus}
            remaining={order.remaining}
          />
        )}
      </span>
    ),
  },
];
