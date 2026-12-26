import { DelayedError, type Job, Queue, Worker } from "bullmq";
import {
  redisUrl,
  RETRY_MINUTES,
  SCHEDULE_QUEUE,
  SEND_QUEUE,
  type SendJob,
} from "./queue";
import {
  sendSubscriptionReminders,
  syncSubscriptions,
} from "./services/subscription";
import { deliver } from "./services/whatsapp/deliver";
import {
  checkDevices,
  deleteOldNotifications,
  requeueStuck,
  sendPickupReminders,
} from "./services/whatsapp/scheduled";

/** §20.4, dalam WIB. Backup menyusul di Sprint 7. */
const SCHEDULES: Record<string, { pattern: string; run: () => unknown }> = {
  "pickup-reminders": {
    pattern: "0 9 * * *",
    run: () => sendPickupReminders(),
  },
  "sync-subscriptions": {
    pattern: "0 * * * *",
    run: () => syncSubscriptions(),
  },
  "subscription-reminders": {
    pattern: "0 8 * * *",
    run: () => sendSubscriptionReminders(),
  },
  "check-devices": { pattern: "*/15 * * * *", run: checkDevices },
  "requeue-stuck": { pattern: "*/5 * * * *", run: () => requeueStuck() },
  "delete-old-notifications": {
    pattern: "0 3 * * 0",
    run: () => deleteOldNotifications(),
  },
};

export async function processSendJob(job: Job<SendJob>, token?: string) {
  const { notificationId, hasSlot } = job.data;
  // Giliran hanya berlaku sekali; percobaan ulang harus mengantre lagi.
  if (hasSlot) await job.updateData({ notificationId });
  const wait = await deliver(BigInt(notificationId), {
    hasSlot,
    lastAttempt: job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
  });
  if (wait) {
    await job.updateData({ notificationId, hasSlot: wait.hasSlot });
    await job.moveToDelayed(Date.now() + wait.waitMs, token);
    throw new DelayedError(); // bukan kegagalan; jatah percobaan tidak berkurang
  }
}

export const backoffStrategy = (attemptsMade: number) =>
  (RETRY_MINUTES[attemptsMade - 1] ?? 15) * 60_000;

/** Nyalakan semua worker. Mengembalikan fungsi untuk mematikannya dengan rapi. */
export async function startWorker() {
  const connection = { url: redisUrl() };
  const schedule = new Queue(SCHEDULE_QUEUE, { connection });
  const sender = new Worker<SendJob>(SEND_QUEUE, processSendJob, {
    connection,
    concurrency: 10,
    settings: { backoffStrategy },
  });
  const scheduler = new Worker(
    SCHEDULE_QUEUE,
    async (job) => {
      await SCHEDULES[job.name]?.run();
    },
    { connection },
  );
  const onError = (error: Error) => console.error("Redis:", error.message);
  schedule.on("error", onError);
  for (const worker of [sender, scheduler] as Worker[]) {
    worker.on("error", onError);
    worker.on("failed", (job: Job | undefined, error: Error) =>
      console.error(`Job ${job?.name} ${job?.id} gagal:`, error.message),
    );
  }
  for (const [name, { pattern }] of Object.entries(SCHEDULES)) {
    await schedule.upsertJobScheduler(
      name,
      { pattern, tz: "Asia/Jakarta" },
      { name, opts: { removeOnComplete: true, removeOnFail: 50 } },
    );
  }
  await requeueStuck(); // yang tertinggal selama worker mati
  return async () => {
    await Promise.all([sender.close(), scheduler.close()]);
    await schedule.close();
  };
}
