import { type JobsOptions, Queue } from "bullmq";

export const SEND_QUEUE = "send-whatsapp";
export const SCHEDULE_QUEUE = "scheduled";

export type SendJob = {
  notificationId: string;
  /** Sudah memegang giliran kirim; lihat deliver(). */
  hasSlot?: boolean;
};

/** Jeda sebelum percobaan ke-2, 3, dan 4 (§15.2). */
export const RETRY_MINUTES = [1, 5, 15];

export function redisUrl() {
  const url = process.env.REDIS_URL;
  if (!url) throw new Error("REDIS_URL belum diisi");
  return url;
}

const globalForQueue = globalThis as unknown as { sendQueue?: Queue<SendJob> };

/** Dibuat saat pertama dipakai supaya `next build` tidak menyentuh Redis. */
export function sendQueue() {
  if (!globalForQueue.sendQueue) {
    const queue = new Queue<SendJob>(SEND_QUEUE, {
      // Redis mati: gagal cepat, bukan menahan request.
      connection: { url: redisUrl(), enableOfflineQueue: false },
    });
    queue.on("error", (error) => console.error("Redis:", error.message));
    globalForQueue.sendQueue = queue;
  }
  return globalForQueue.sendQueue;
}

const JOB_OPTIONS = {
  attempts: RETRY_MINUTES.length + 1,
  backoff: { type: "custom" },
  // Riwayatnya ada di tabel notifications. Dihapus supaya jobId bisa dipakai saat kirim ulang.
  removeOnComplete: true,
  removeOnFail: true,
} satisfies JobsOptions;

/**
 * Masukkan pesan ke antrean setelah transaksinya selesai. Tidak pernah melempar error: order tetap
 * tersimpan walau Redis mati, dan requeueStuck() di worker menyusulkan pesan yang tertinggal.
 */
export async function enqueueMessages(ids: bigint[]) {
  if (ids.length === 0) return;
  let timer: NodeJS.Timeout | undefined;
  try {
    const adding = sendQueue().addBulk(
      ids.map((id) => ({
        name: SEND_QUEUE,
        data: { notificationId: String(id) },
        // Id sama diabaikan selama job-nya masih menunggu, jadi aman dipanggil dua kali.
        opts: { ...JOB_OPTIONS, jobId: `notification-${id}` },
      })),
    );
    adding.catch(() => {}); // bisa gagal setelah batas waktu di bawah lewat
    await Promise.race([
      adding,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Redis tidak merespons")),
          1500,
        );
      }),
    ]);
  } catch (error) {
    console.error(
      "Pesan belum masuk antrean, akan disusulkan worker:",
      error instanceof Error ? error.message : error,
    );
  } finally {
    clearTimeout(timer);
  }
}
