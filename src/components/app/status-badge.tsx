import {
  CircleCheck,
  CircleX,
  Inbox,
  type LucideIcon,
  PackageCheck,
  Shirt,
  WashingMachine,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/order-status";

const STYLES: Record<OrderStatus, { icon: LucideIcon; color: string }> = {
  received: {
    icon: Inbox,
    color: "bg-status-received-soft text-status-received",
  },
  washing: {
    icon: WashingMachine,
    color: "bg-status-washing-soft text-status-washing",
  },
  ironing: { icon: Shirt, color: "bg-status-ironing-soft text-status-ironing" },
  done: { icon: CircleCheck, color: "bg-status-done-soft text-status-done" },
  picked_up: {
    icon: PackageCheck,
    color:
      "bg-status-picked-up-soft text-status-picked-up inset-ring-status-picked-up-line inset-ring",
  },
  cancelled: {
    icon: CircleX,
    color: "bg-status-cancelled-soft text-status-cancelled",
  },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { icon, color } = STYLES[status];
  return (
    <Badge icon={icon} className={color}>
      {STATUS_LABELS[status]}
    </Badge>
  );
}
