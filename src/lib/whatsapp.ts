import type {
  MessageEvent,
  NotificationStatus,
} from "@/generated/prisma/enums";

/** Event §15.1 beserta teks bawaannya. Laundry menyimpan versi sendiri di message_templates. */
export const MESSAGE_EVENTS = {
  order_received: {
    label: "Order diterima",
    trigger: "Dikirim saat order disimpan",
    body: "Halo {nama}, cucian Anda sudah kami terima di {laundry}. Nota {kode}, {ringkasan_item}, total {total}. Estimasi selesai {estimasi}. Cek status: {link}",
  },
  order_done: {
    label: "Siap diambil",
    trigger: "Dikirim saat status menjadi Selesai",
    body: "Halo {nama}, cucian Anda ({kode}) sudah selesai dan siap diambil. Tagihan: {sisa_tagihan}. Bayar via QRIS/transfer: {link}",
  },
  pickup_reminder: {
    label: "Pengingat ambil",
    trigger:
      "Dikirim jam 09.00 jika cucian belum diambil lebih dari 3 hari, paling banyak 2 kali",
    body: "Pengingat: cucian Anda ({kode}) masih menunggu diambil di {laundry}. {alamat}",
  },
  payment_received: {
    label: "Pembayaran lunas",
    trigger: "Dikirim saat tagihan lunas",
    body: "Terima kasih {nama}, pembayaran {total} untuk nota {kode} sudah kami terima.",
  },
} satisfies Record<
  MessageEvent,
  { label: string; trigger: string; body: string }
>;

export const EVENT_LIST = Object.keys(MESSAGE_EVENTS) as MessageEvent[];

/** Variabel template dengan contoh isinya untuk pratinjau. */
export const SAMPLE_VARIABLES = {
  nama: "Rina",
  laundry: "Laundry Anda",
  kode: "LD-2612-0007",
  total: "Rp24.500",
  sisa_tagihan: "Rp14.500",
  estimasi: "29 Des, 10.00",
  link: "https://laundryku.id/s/contoh",
  alamat: "Jl. Melati No. 5",
  ringkasan_item: "3,5 kg Cuci Kering Setrika",
  tanggal: "26 Des 2026",
};

export type MessageVariables = Record<keyof typeof SAMPLE_VARIABLES, string>;

const PLACEHOLDER = /\{([^{}\s]*)\}/g;

/** Sekali jalan, jadi "{total}" di dalam nama pelanggan tidak ikut diganti. */
export function renderTemplate(body: string, variables: MessageVariables) {
  return body
    .replace(PLACEHOLDER, (match, name: string) =>
      Object.hasOwn(variables, name)
        ? variables[name as keyof MessageVariables]
        : match,
    )
    .trim();
}

export const unknownVariables = (body: string) => [
  ...new Set(
    [...body.matchAll(PLACEHOLDER)]
      .filter(([, name]) => !Object.hasOwn(SAMPLE_VARIABLES, name!))
      .map(([match]) => match),
  ),
];

export const NOTIFICATION_LABELS: Record<NotificationStatus, string> = {
  queued: "Menunggu dikirim",
  sent: "Terkirim",
  failed: "Gagal",
};

/** Membuka chat dengan teks siap kirim; pengguna sendiri yang menekan kirim. */
export const chatUrl = (phone: string, text = "") =>
  `https://wa.me/${phone}${text && `?text=${encodeURIComponent(text)}`}`;
