/**
 * Hitungan order. Dipakai form (pratinjau) dan server (yang disimpan), jadi hasilnya selalu sama.
 * Semuanya bilangan bulat supaya tidak ada galat desimal: uang dalam rupiah, jumlah dalam
 * perseratus (3,5 kg = 350), persen dalam perseratus persen (12,5% = 1250).
 */
import type { ServiceUnit } from "@/generated/prisma/enums";

/** Batas kolom Decimal(12,2). */
export const MAX_AMOUNT = 9_999_999_999;

/** "3,5" / "3.5" -> 350 */
export function toHundredths(value: string): number {
  const [whole = "0", fraction = ""] = value.replace(",", ".").split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2));
}

/** 350 -> "3.5" */
export function fromHundredths(value: number): string {
  return `${Math.floor(value / 100)}.${String(value % 100).padStart(2, "0")}`.replace(
    /\.?0+$/,
    "",
  );
}

/** Bagi lalu bulatkan ke terdekat (setengah ke atas) tanpa pecahan float. */
const divideRounded = (a: number, b: number) =>
  Math.floor((a + Math.floor(b / 2)) / b);

export type Discount =
  { type: "amount"; amount: number } | { type: "percent"; hundredths: number };

/** null jika isian tidak valid. Kosong berarti tanpa diskon. */
export function parseDiscount(
  type: "amount" | "percent",
  value: string,
): Discount | null {
  if (type === "amount") {
    if (!/^(\d{0,10}|\d{1,3}(\.\d{3}){1,3})$/.test(value)) return null;
    return { type, amount: Number(value.replaceAll(".", "")) };
  }
  if (!/^(\d{1,3}([.,]\d{1,2})?)?$/.test(value)) return null;
  const hundredths = toHundredths(value || "0");
  return hundredths <= 10_000 ? { type, hundredths } : null;
}

export type PricedService = {
  unit: ServiceUnit;
  /** Rupiah per satuan. */
  price: number;
  /** Perseratus satuan; 0 = tanpa minimal. */
  minQty: number;
};

/**
 * Jumlah yang ditagih: berat (kg) dibulatkan ke kelipatan terdekat sesuai pengaturan laundry,
 * lalu dinaikkan ke minimal order jika kurang.
 */
export function billableQty(
  qty: number,
  service: Pick<PricedService, "unit" | "minQty">,
  weightRounding: number,
): number {
  const rounded =
    service.unit === "kg"
      ? Math.max(
          weightRounding,
          divideRounded(qty, weightRounding) * weightRounding,
        )
      : qty;
  return Math.max(rounded, service.minQty);
}

/** Barang satuan tidak bisa pecahan. */
export const allowsFraction = (unit: ServiceUnit) =>
  unit === "kg" || unit === "meter";

export function calculateOrder(
  lines: { service: PricedService; qty: number }[],
  discount: Discount,
  weightRounding: number,
) {
  const items = lines.map(({ service, qty }) => {
    const billed = billableQty(qty, service, weightRounding);
    return {
      qty: billed,
      subtotal: divideRounded(billed * service.price, 100),
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const discountAmount =
    discount.type === "amount"
      ? discount.amount
      : divideRounded(subtotal * discount.hundredths, 10_000);
  return {
    items,
    subtotal,
    discount: discountAmount,
    total: subtotal - discountAmount,
  };
}
