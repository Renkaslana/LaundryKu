import type { PaymentMethod, PaymentStatus } from "@/generated/prisma/enums";

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  unpaid: "Belum bayar",
  partial: "DP",
  paid: "Lunas",
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Tunai",
  qris: "QRIS",
  transfer: "Transfer",
};

/** Status bayar selalu dihitung dari jumlahnya (§7.4), dalam rupiah bulat. */
export function paymentStatusFor(total: number, paid: number): PaymentStatus {
  if (paid >= total) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}
