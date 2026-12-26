import type { PaymentStatus } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Status bayar sebagai teks, supaya tidak bersaing dengan badge status cucian. */
export function PaymentText({
  status,
  remaining,
  className,
}: {
  status: PaymentStatus;
  /** Sisa tagihan, rupiah bulat. Kosongkan jika sisanya sudah tertulis di dekatnya. */
  remaining?: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-sm tabular-nums",
        status === "paid"
          ? "text-muted-foreground"
          : "text-payment-partial font-semibold",
        className,
      )}
    >
      {status === "paid"
        ? "Lunas"
        : status === "partial"
          ? remaining === undefined
            ? "DP"
            : `DP, sisa ${formatRupiah(remaining)}`
          : "Belum bayar"}
    </span>
  );
}
