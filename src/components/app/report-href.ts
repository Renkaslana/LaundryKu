import type { Period } from "@/lib/period";

export type ReportValues = Period & { method: string; cashier: string };

export const reportHref = (values: ReportValues, page = 1) => {
  const params = new URLSearchParams(
    Object.entries(values).filter(([, value]) => value),
  );
  if (page > 1) params.set("page", String(page));
  return `/app/reports?${params}`;
};
