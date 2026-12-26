import type { SubscriptionStatus } from "@/generated/prisma/enums";

const DAY = 86_400_000;
/** §7.6: masih bisa dipakai penuh selama ini setelah berakhir, lalu mode baca saja. */
export const GRACE_DAYS = 3;

export const SUBSCRIPTION_LABELS: Record<SubscriptionStatus, string> = {
  trial: "Masa coba",
  active: "Aktif",
  grace: "Masa tenggang",
  expired: "Habis",
  cancelled: "Dihentikan",
};

export const PAYMENT_STATUS_LABELS = {
  pending: "Menunggu diperiksa",
  approved: "Diterima",
  rejected: "Ditolak",
} as const;

/** Fitur paket yang sudah ada di aplikasi; kunci sama dengan plans.features. */
export const PLAN_FEATURES = {
  fullReports: "Laporan rinci per kasir",
  export: "Ekspor laporan PDF dan Excel",
  autoReminders: "Pengingat otomatis untuk cucian yang belum diambil",
} as const;
export type PlanFeature = keyof typeof PLAN_FEATURES;

/**
 * Status sebenarnya saat ini. Kolom `status` hanya diperbarui worker tiap jam, jadi jangan dipakai
 * langsung untuk memutuskan akses.
 */
export function effectiveStatus(
  { status, endsAt }: { status: SubscriptionStatus; endsAt: Date },
  now = new Date(),
): SubscriptionStatus {
  if (status === "cancelled") return status;
  const late = now.getTime() - endsAt.getTime();
  if (late < 0) return status === "trial" ? "trial" : "active";
  return late < GRACE_DAYS * DAY ? "grace" : "expired";
}

export const isReadOnlyStatus = (status: SubscriptionStatus | undefined) =>
  status === undefined || status === "expired" || status === "cancelled";

/** Pilihan lama langganan. Setahun membayar 10 bulan (§10). */
export const MONTH_OPTIONS = [1, 3, 6, 12] as const;

export const paidMonths = (months: number) => (months === 12 ? 10 : months);

/** Rupiah bulat. */
export const subscriptionPrice = (priceMonthly: number, months: number) =>
  priceMonthly * paidMonths(months);

export const periodDays = (months: number) =>
  months === 12 ? 365 : months * 30;

/**
 * Tanggal berakhir baru. Sisa hari tidak hangus; jika pindah antar paket berbayar, sisanya
 * dikonversi menurut harga (20 hari Basic = 10 hari Pro).
 */
export function renewedEnd({
  status,
  endsAt,
  oldPrice,
  newPrice,
  months,
  now = new Date(),
}: {
  status: SubscriptionStatus;
  endsAt: Date;
  oldPrice: number;
  newPrice: number;
  months: number;
  now?: Date;
}) {
  let remaining = Math.max(0, endsAt.getTime() - now.getTime());
  const isPaid = effectiveStatus({ status, endsAt }, now) === "active";
  if (isPaid && oldPrice > 0 && newPrice > 0) {
    remaining = (remaining * oldPrice) / newPrice;
  }
  return new Date(
    now.getTime() + Math.round(remaining) + periodDays(months) * DAY,
  );
}
