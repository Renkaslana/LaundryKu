import { Badge } from "@/components/ui/badge";
import type { PaymentStatus } from "@/generated/prisma/enums";
import { PAYMENT_LABELS } from "@/lib/payment";
import { cn } from "@/lib/utils";

const COLORS: Record<PaymentStatus, string> = {
  unpaid: "bg-status-cancelled-soft text-status-cancelled",
  partial: "bg-payment-partial-soft text-payment-partial",
  paid: "bg-status-done-soft text-status-done",
};

/** Tanpa ikon, supaya mudah dibedakan dari status cucian di sebelahnya. */
export function PaymentLabel({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <Badge className={cn(COLORS[status], className)}>
      {PAYMENT_LABELS[status]}
    </Badge>
  );
}
