import "dotenv/config";
import { startWorker } from "@/server/worker";

/** Proses terpisah dari web (§12): kirim WhatsApp dan tugas terjadwal. */
const stop = await startWorker();
console.log("Worker LaundryKu berjalan");

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, async () => {
    await stop();
    process.exit(0);
  });
}
