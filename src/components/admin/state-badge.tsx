import { Badge } from "@/components/ui/badge";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { LAUNDRY_VIEWS, type LaundryState } from "@/lib/laundry-list";
import { cn } from "@/lib/utils";

const COLORS: Record<LaundryState, string> = {
  trial: "bg-status-washing-soft text-status-washing",
  active: "bg-status-done-soft text-status-done",
  expired: "bg-status-cancelled-soft text-status-cancelled",
  unverified: "bg-status-received-soft text-status-received",
  suspended: "bg-status-received-soft text-status-received",
};

/** Keadaan laundry. Namanya sama dengan tab di daftar laundry. */
export function StateBadge({
  state,
  status,
}: {
  state: LaundryState;
  status: SubscriptionStatus | undefined;
}) {
  const grace = status === "grace" && (state === "trial" || state === "active");
  return (
    <Badge
      className={cn(
        "whitespace-nowrap",
        grace ? "bg-payment-partial-soft text-payment-partial" : COLORS[state],
      )}
    >
      {grace ? "Masa tenggang" : LAUNDRY_VIEWS[state]}
    </Badge>
  );
}
