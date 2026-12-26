import type { PaymentStatus } from "@/generated/prisma/enums";
import { PAYMENT_LABELS } from "@/lib/payment";
import { cn } from "@/lib/utils";

const COLORS: Record<PaymentStatus, string> = {
  unpaid: "text-status-cancelled",
  partial: "text-payment-partial",
  paid: "text-status-done",
};

/** Teks berwarna, bukan kotak, supaya tidak bersaing dengan status cucian di sebelahnya. */
export function PaymentLabel({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) {
  return (
    <span className={cn("shrink-0 font-medium", COLORS[status], className)}>
      {PAYMENT_LABELS[status]}
    </span>
  );
}
