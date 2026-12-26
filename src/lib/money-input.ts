const grouped = new Intl.NumberFormat("id-ID");

/** "Rp15.000" -> "15000". Nol di depan dibuang, paling banyak 10 angka. */
export const moneyDigits = (text: string) =>
  text
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 10);

/** "15000" -> "15.000" */
export const groupDigits = (digits: string) =>
  digits === "" ? "" : grouped.format(Number(digits));

/** Letak kursor di teks berpemisah, tepat setelah `count` angka. */
export function caretAfterDigits(text: string, count: number): number {
  if (count === 0) return 0;
  let seen = 0;
  for (let i = 0; i < text.length; i++) {
    if (/\d/.test(text[i]!) && ++seen === count) return i + 1;
  }
  return text.length;
}
