import type { OrderStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";

const COLORS: Record<OrderStatus, string> = {
  received: "text-status-received bg-status-received/10",
  washing: "text-status-washing bg-status-washing/10",
  ironing: "text-status-ironing bg-status-ironing/10",
  done: "text-status-done bg-status-done/10",
  picked_up: "text-status-picked-up bg-status-picked-up/15",
  cancelled: "text-status-cancelled bg-status-cancelled/10",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 rounded-md px-2 py-0.5 text-sm font-medium",
        COLORS[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
