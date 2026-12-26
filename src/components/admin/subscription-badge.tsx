import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { SUBSCRIPTION_LABELS } from "@/lib/subscription";
import { cn } from "@/lib/utils";

const COLORS: Record<SubscriptionStatus, string> = {
  trial: "text-status-washing bg-status-washing/10",
  active: "text-status-done bg-status-done/10",
  grace: "text-payment-partial bg-warning/15",
  expired: "text-status-cancelled bg-status-cancelled/10",
  cancelled: "text-status-received bg-status-received/10",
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
    <span
      className={cn(
        "inline-flex shrink-0 rounded-md px-2 py-0.5 text-sm font-medium",
        COLORS[shown],
      )}
    >
      {suspended
        ? "Dinonaktifkan"
        : status
          ? SUBSCRIPTION_LABELS[status]
          : "Tanpa langganan"}
    </span>
  );
}
