/** Tanggal kalender WIB berbentuk "2026-12-26". WIB tidak punya waktu musim panas, jadi selalu +7. */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const wibDay = (date: Date) =>
  new Date(date.getTime() + 7 * HOUR).toISOString().slice(0, 10);

/** Awal hari itu menurut WIB, atau undefined jika bukan tanggal yang ada di kalender. */
export function wibMidnight(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const date = new Date(`${day}T00:00:00+07:00`);
  return !Number.isNaN(date.getTime()) && wibDay(date) === day
    ? date
    : undefined;
}

export const addDays = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

export type Period = { from: string; to: string };

/** Batas waktu untuk query; tanggal "sampai" ikut dihitung. */
export const periodRange = ({ from, to }: Period) => ({
  gte: wibMidnight(from)!,
  lt: wibMidnight(addDays(to, 1))!,
});

/** Senin sebagai awal minggu. */
export function weekStart(day: string) {
  return addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
}

export const monthStart = (day: string) => `${day.slice(0, 7)}-01`;

export function presetPeriods(today: string) {
  const lastMonthEnd = addDays(monthStart(today), -1);
  return [
    { label: "Hari ini", from: today, to: today },
    { label: "Minggu ini", from: weekStart(today), to: today },
    { label: "Bulan ini", from: monthStart(today), to: today },
    { label: "Bulan lalu", from: monthStart(lastMonthEnd), to: lastMonthEnd },
  ];
}
