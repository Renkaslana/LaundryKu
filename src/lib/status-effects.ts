import type { OrderStatus } from "@/generated/prisma/enums";

export type StatusTarget = {
  status: OrderStatus;
  /** Sisa tagihan, rupiah bulat. */
  remaining: number;
  /** Pelanggan mau dan bisa menerima pesan "Siap diambil". */
  notify: boolean;
};

/** Keterangan di dekat tombol yang mengirim pesan "Siap diambil". */
export const doneNotice = (waDown: boolean) =>
  waDown
    ? "WhatsApp terputus, jadi pelanggan belum tentu dikabari"
    : "Tandai selesai langsung mengabari pelanggan lewat WhatsApp";

/** Akibat perubahan status yang harus diketahui pengguna sebelum menekan tombol. */
export function statusEffects<T extends StatusTarget>(
  orders: T[],
  to: OrderStatus,
) {
  return {
    /** Jumlah pesan "Siap diambil". Mundur dari "Diambil" adalah koreksi, tidak mengirim pesan. */
    messages:
      to === "done"
        ? orders.filter((o) => o.notify && o.status !== "picked_up").length
        : 0,
    unpaid: to === "picked_up" ? orders.filter((o) => o.remaining > 0) : [],
  };
}
