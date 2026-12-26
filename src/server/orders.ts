import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import {
  allowsFraction,
  calculateOrder,
  fromHundredths,
  MAX_AMOUNT,
  parseDiscount,
  toHundredths,
} from "@/lib/order-calc";
import type { ActionResult, orderSchema } from "@/lib/schemas";
import type { tenantDb } from "./db";
import { runAction } from "./tenant";

type Db = ReturnType<typeof tenantDb>;
export type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];
type ParsedOrder = z.output<typeof orderSchema>;

export const ORDER_NOT_FOUND = {
  ok: false,
  error: "Order tidak ditemukan",
} as const;

/** Batalkan transaksi dan kembalikan pesan ke pengguna. */
export class Rejected extends Error {
  constructor(readonly result: ActionResult) {
    super("rejected");
  }
}

export function runOrderAction(action: () => Promise<ActionResult>) {
  return runAction(async () => {
    try {
      const result = await action();
      if (result.ok) revalidatePath("/app", "layout");
      return result;
    } catch (error) {
      if (error instanceof Rejected) return error.result;
      throw error;
    }
  });
}

/** Batas tunggu saat banyak order dibuat bersamaan dan mengantre kunci kode nota. */
export const TX_OPTIONS = { maxWait: 10_000, timeout: 15_000 };

// Tanpa 0/O, 1/l/I supaya mudah dibaca. 56^12 kemungkinan.
const TOKEN_ALPHABET =
  "23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export const createPublicToken = () =>
  Array.from(
    { length: 12 },
    () => TOKEN_ALPHABET[randomInt(TOKEN_ALPHABET.length)],
  ).join("");

/** "2612" untuk Desember 2026 menurut WIB. */
export function invoicePeriod(now: Date) {
  const wib = new Date(now.getTime() + 7 * 3_600_000).toISOString();
  return wib.slice(2, 4) + wib.slice(5, 7);
}

/**
 * Kode nota berikutnya, mis. LD-2612-0007; nomor mulai dari 1 tiap bulan. UPDATE mengunci baris
 * laundry sampai transaksi selesai, jadi order bersamaan mengantre dan tidak pernah dobel.
 * Panggil selambat mungkin di dalam transaksi supaya kuncinya sebentar.
 */
export async function nextOrderCode(tx: Tx, laundryId: bigint, now: Date) {
  const where = { id: laundryId };
  const period = invoicePeriod(now);
  let laundry = await tx.laundry.update({
    where,
    data: { invoiceSequence: { increment: 1 } },
  });
  if (laundry.invoicePeriod !== period) {
    laundry = await tx.laundry.update({
      where,
      data: { invoicePeriod: period, invoiceSequence: 1 },
    });
  }
  const sequence = String(laundry.invoiceSequence).padStart(4, "0");
  return `${laundry.invoicePrefix}-${period}-${sequence}`;
}

type Snapshot = {
  serviceId: bigint;
  serviceName: string;
  unit: "kg" | "pcs" | "pair" | "meter";
  price: { toFixed(digits: number): string };
};

/**
 * Hitung order dari harga di database; harga dari client tidak pernah dipakai. Saat mengubah
 * order, layanan yang sudah ada memakai snapshot lamanya (F3).
 */
export async function priceOrder(
  db: Db,
  laundryId: bigint,
  input: ParsedOrder,
  existing: Snapshot[] = [],
) {
  const [laundry, services] = await Promise.all([
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
    db.service.findMany({
      where: { id: { in: input.items.map((i) => BigInt(i.serviceId)) } },
    }),
  ]);

  const lines = [];
  for (const [index, item] of input.items.entries()) {
    const service = services.find((s) => String(s.id) === item.serviceId);
    const old = existing.find((s) => String(s.serviceId) === item.serviceId);
    if (!service || (!service.isActive && !old)) {
      return {
        error: "Ada layanan yang sudah tidak aktif, muat ulang halaman",
      };
    }
    const unit = old?.unit ?? service.unit;
    const qty = toHundredths(item.qty);
    if (!allowsFraction(unit) && qty % 100 !== 0) {
      return {
        error: `Jumlah ${service.name} harus bilangan bulat`,
        field: `items.${index}.qty`,
      };
    }
    lines.push({
      qty,
      serviceId: service.id,
      serviceName: old?.serviceName ?? service.name,
      durationHours: service.durationHours,
      service: {
        unit,
        price: Number((old ?? service).price.toFixed(0)),
        minQty: toHundredths(service.minQty.toString()),
      },
    });
  }

  const result = calculateOrder(
    lines,
    parseDiscount(input.discountType, input.discountValue)!,
    toHundredths(laundry.weightRounding.toString()),
  );
  if (result.total < 0) {
    return { error: "Diskon melebihi subtotal", field: "discountValue" };
  }
  if (result.subtotal > MAX_AMOUNT) {
    return { error: "Total order terlalu besar" };
  }

  return {
    subtotal: result.subtotal,
    discount: result.discount,
    total: result.total,
    durationHours: Math.max(...lines.map((l) => l.durationHours)),
    items: lines.map((line, i) => ({
      serviceId: line.serviceId,
      serviceName: line.serviceName,
      unit: line.service.unit,
      price: line.service.price,
      qty: fromHundredths(result.items[i]!.qty),
      subtotal: result.items[i]!.subtotal,
    })),
  };
}
