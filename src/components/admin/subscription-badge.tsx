import { Badge } from "@/components/ui/badge";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { SUBSCRIPTION_LABELS } from "@/lib/subscription";

const COLORS: Record<SubscriptionStatus, string> = {
  trial: "bg-status-washing-soft text-status-washing",
  active: "bg-status-done-soft text-status-done",
  grace: "bg-payment-partial-soft text-payment-partial",
  expired: "bg-status-cancelled-soft text-status-cancelled",
  cancelled: "bg-status-received-soft text-status-received",
};

export function SubscriptionBadge({
  status,
  suspended,
}: {
  status: SubscriptionStatus | undefined;
  suspended: boolean;
}) {
  const shown = suspended || !status ? "cancelled" : status;
  return (
    <Badge className={COLORS[shown]}>
      {suspended
        ? "Dinonaktifkan"
        : status
          ? SUBSCRIPTION_LABELS[status]
          : "Tanpa langganan"}
    </Badge>
  );
}
