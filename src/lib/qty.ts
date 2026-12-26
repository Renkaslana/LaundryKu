import { fromHundredths, toHundredths } from "./order-calc";

/** Isian jumlah yang sah: "3", "3,5", atau "3.25". */
export const QTY_PATTERN = /^\d{1,4}([.,]\d{1,2})?$/;

const MAX_QTY = 999_999; // 9999,99 dalam perseratus, sesuai QTY_PATTERN

/**
 * Tambah atau kurangi isian jumlah. `step` dalam perseratus (1 kg = 100). Hasil di bawah atau
 * sama dengan nol menjadi kosong, artinya layanan itu tidak dipilih.
 */
export function stepQty(value: string, step: number): string {
  const text = value.trim();
  const current = QTY_PATTERN.test(text) ? toHundredths(text) : 0;
  const next = Math.min(current + step, MAX_QTY);
  return next > 0 ? fromHundredths(next).replace(".", ",") : "";
}
