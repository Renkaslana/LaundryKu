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

/** Uang kertas yang biasa disodorkan untuk tagihan ini, selain uang pas. */
export function cashOptions(amount: number): number[] {
  if (amount <= 0) return [];
  const options = [10_000, 50_000, 100_000]
    .map((note) => Math.ceil(amount / note) * note)
    .filter((value) => value > amount);
  return [...new Set(options)].slice(0, 2);
}

/** Status bayar selalu dihitung dari jumlahnya (§7.4), dalam rupiah bulat. */
export function paymentStatusFor(total: number, paid: number): PaymentStatus {
  if (paid >= total) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}
