import type { OrderStatus } from "@/generated/prisma/enums";

export const STATUS_LABELS: Record<OrderStatus, string> = {
  received: "Diterima",
  washing: "Dicuci",
  ironing: "Disetrika",
  done: "Selesai",
  picked_up: "Diambil",
  cancelled: "Dibatalkan",
};

/** Label tombol: kata kerja sehari-hari (§17.1). */
export const STATUS_ACTIONS: Record<OrderStatus, string> = {
  received: "Kembalikan ke Diterima",
  washing: "Mulai cuci",
  ironing: "Mulai setrika",
  done: "Tandai selesai",
  picked_up: "Tandai diambil",
  cancelled: "Batalkan order",
};

/** Urutan normal, tanpa `cancelled`. */
export const STATUS_FLOW = [
  "received",
  "washing",
  "ironing",
  "done",
  "picked_up",
] as const satisfies OrderStatus[];

/** Langkah maju (§7.3): satu langkah, kecuali setrika yang boleh dilewati. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  received: ["washing"],
  washing: ["ironing", "done"],
  ironing: ["done"],
  done: ["picked_up"],
  picked_up: [],
  cancelled: [],
};

export const nextStatuses = (from: OrderStatus) => NEXT[from];

/** Tindakan yang ditawarkan menurut keadaan order. Yang pertama adalah tombol utama. */
export function orderSteps(
  status: OrderStatus,
  owing: boolean,
): (OrderStatus | "pay")[] {
  const next = NEXT[status];
  if (!owing || status === "cancelled") return next;
  // Cucian yang siap diserahkan dibayar dulu.
  return status === "done" || status === "picked_up"
    ? ["pay", ...next]
    : [...next, "pay"];
}

/** Owner boleh mengoreksi ke status mana pun. Pembatalan punya jalur sendiri (butuh alasan). */
export function canChangeStatus(
  from: OrderStatus,
  to: OrderStatus,
  isOwner: boolean,
): boolean {
  if (from === to || from === "cancelled" || to === "cancelled") return false;
  return isOwner || NEXT[from].includes(to);
}

/** Order hanya bisa diubah sebelum selesai (F5.7). */
export const EDITABLE_STATUSES: OrderStatus[] = [
  "received",
  "washing",
  "ironing",
];

export type TimelineStep = {
  status: OrderStatus;
  state: "done" | "current" | "upcoming";
  at: Date | null;
};

/**
 * Langkah untuk halaman status pelanggan. Setrika yang dilewati tidak ditampilkan. Waktu diambil
 * dari catatan terakhir; langkah yang dibatalkan oleh koreksi owner kembali tanpa waktu.
 */
export function buildTimeline(
  status: OrderStatus,
  logs: { toStatus: OrderStatus; createdAt: Date }[],
): TimelineStep[] {
  if (status === "cancelled") return [];
  const current = STATUS_FLOW.indexOf(status);
  return STATUS_FLOW.flatMap((step, index) => {
    const log = logs.findLast((l) => l.toStatus === step);
    if (step === "ironing" && index < current && !log) return [];
    return {
      status: step,
      state:
        index < current ? "done" : index === current ? "current" : "upcoming",
      at: index <= current ? (log?.createdAt ?? null) : null,
    } as const;
  });
}
