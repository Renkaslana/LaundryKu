import type { SubscriptionStatus } from "@/generated/prisma/enums";

/** Tab daftar laundry di panel admin. Setiap laundry ada di tepat satu tab selain dua yang pertama. */
export const LAUNDRY_VIEWS = {
  "": "Semua",
  attention: "Perlu perhatian",
  trial: "Masa coba",
  active: "Berlangganan",
  expired: "Habis",
  unverified: "Belum verifikasi",
  suspended: "Nonaktif",
} as const;
export type LaundryView = keyof typeof LAUNDRY_VIEWS;
export type LaundryState = Exclude<LaundryView, "" | "attention">;

export const LAUNDRY_SORTS = {
  "": "Terbaru daftar",
  ends: "Segera berakhir",
  orders: "Order terbanyak",
} as const;
export type LaundrySort = keyof typeof LAUNDRY_SORTS;

export type LaundryFilters = {
  q: string;
  view: LaundryView;
  sort: LaundrySort;
};

const oneOf = <T extends object>(options: T, value: unknown) =>
  (typeof value === "string" && Object.hasOwn(options, value)
    ? value
    : "") as keyof T;

export const parseLaundryFilters = (
  params: Record<string, unknown>,
): LaundryFilters => ({
  q: typeof params.q === "string" ? params.q.trim().slice(0, 100) : "",
  view: oneOf(LAUNDRY_VIEWS, params.status),
  sort: oneOf(LAUNDRY_SORTS, params.sort),
});

export function laundriesHref(
  { q = "", view = "", sort = "" }: Partial<LaundryFilters>,
  page = 1,
) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (view) params.set("status", view);
  if (sort) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/admin/laundries?${params}` : "/admin/laundries";
}

/** `paid`: pernah membayar. Masa tenggang masih bisa dipakai, jadi ikut keadaan sebelumnya. */
export function laundryState({
  suspended,
  verified,
  status,
  paid,
}: {
  suspended: boolean;
  verified: boolean;
  status: SubscriptionStatus | undefined;
  paid: boolean;
}): LaundryState {
  if (suspended) return "suspended";
  if (!verified) return "unverified";
  if (status === "active") return "active";
  if (status === "trial") return "trial";
  if (status === "grace") return paid ? "active" : "trial";
  return "expired";
}

/** "3 hari lagi", "hari ini", "lewat 2 hari" */
export const daysLeftText = (days: number) =>
  days < 0
    ? `lewat ${-days} hari`
    : days === 0
      ? "hari ini"
      : `${days} hari lagi`;
