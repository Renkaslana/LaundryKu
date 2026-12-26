const rupiah = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const date = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const dateTime = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

/** Hanya untuk tampilan; jangan dipakai menghitung. */
export const formatRupiah = (amount: number | string) =>
  `Rp${rupiah.format(Number(amount))}`;

export const formatDate = (value: Date) => date.format(value);

const longDate = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone: "Asia/Jakarta",
});

/** "Sabtu, 26 Desember 2026" */
export const formatLongDate = (value: Date) => longDate.format(value);

const dayMonth = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "2026-12-26" -> "26 Des" */
export const formatDay = (day: string) => dayMonth.format(new Date(day));

/** 1500000 -> "1,5 jt"; untuk sumbu grafik. */
export const formatCompact = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(amount);

export const formatDateTime = (value: Date) => dateTime.format(value);

/** "2.5" atau "2,5" -> "2,5" */
export const formatQty = (value: string) =>
  Number(value.replace(",", ".")).toLocaleString("id-ID", {
    maximumFractionDigits: 2,
  });

/** 72 -> "3 hari", 6 -> "6 jam" */
export const formatDuration = (hours: number) =>
  hours % 24 === 0 ? `${hours / 24} hari` : `${hours} jam`;

export const UNIT_LABELS = {
  kg: "kg",
  pcs: "pcs",
  pair: "pasang",
  meter: "meter",
} as const;
