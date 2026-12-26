import { effectiveStatus } from "@/lib/subscription";
import { tenantDb } from "../../db";
import { hasFeature } from "../../plan";
import { prisma } from "../../prisma";
import { enqueueMessages } from "../../queue";
import { MAX_AGE_MS } from "./deliver";
import { checkDevice } from "./device";
import { createMessages } from "./messages";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MAX_REMINDERS = 2;

/** §7.5: selesai lebih dari 3 hari dan belum diambil, paling banyak 2 kali, jeda 3 hari. */
export async function sendPickupReminders(now = new Date()) {
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const orders = await prisma.order.findMany({
    where: {
      status: "done",
      deletedAt: null,
      // Lewat 30 hari tidak diingatkan, supaya laundry yang baru menghubungkan WhatsApp tidak
      // langsung mengirim ke semua cucian lama.
      doneAt: { lt: ago(3 * DAY), gt: ago(30 * DAY) },
      reminderCount: { lt: MAX_REMINDERS },
      customer: { waOptOut: false },
      laundry: {
        deletedAt: null,
        status: "active",
        waDevice: { isNot: null },
      },
      notifications: {
        none: {
          event: "pickup_reminder",
          // Longgar 1 jam: pengingat sebelumnya dibuat beberapa detik setelah jam 09.00.
          createdAt: { gt: ago(3 * DAY - HOUR) },
        },
      },
    },
    select: { id: true, laundryId: true, reminderCount: true },
    orderBy: { id: "asc" },
  });
  const subscriptions = await prisma.subscription.findMany({
    where: { laundryId: { in: [...new Set(orders.map((o) => o.laundryId))] } },
    orderBy: { endsAt: "desc" },
    distinct: ["laundryId"],
    include: { plan: { select: { features: true } } },
  });
  const latest = new Map(
    subscriptions.map((s) => [
      s.laundryId,
      { ...s, status: effectiveStatus(s, now) },
    ]),
  );

  const created: bigint[] = [];
  for (const { id, laundryId, reminderCount } of orders) {
    // Khusus Pro dan masa coba (§10).
    if (!hasFeature(latest.get(laundryId), "autoReminders")) continue;
    try {
      const ids = await tenantDb(laundryId).$transaction(async (tx) => {
        // Dikunci dulu: worker lain yang berjalan bersamaan mendapat count 0.
        const { count } = await tx.order.updateMany({
          where: { id, status: "done", reminderCount },
          data: { reminderCount: { increment: 1 } },
        });
        if (count === 0) return [];
        const messages = await createMessages(tx, "pickup_reminder", [id]);
        if (messages.length === 0) {
          await tx.order.update({ where: { id }, data: { reminderCount } });
        }
        return messages;
      });
      created.push(...ids);
    } catch (error) {
      console.error(`Pengingat order ${id} gagal dibuat:`, error);
    }
  }
  await enqueueMessages(created);
  return created.length;
}

export async function checkDevices() {
  const devices = await prisma.waDevice.findMany({
    where: { laundry: { deletedAt: null, status: "active" } },
    orderBy: { id: "asc" },
  });
  for (const device of devices) {
    try {
      await checkDevice(device);
    } catch (error) {
      console.error(
        `Cek WhatsApp laundry ${device.laundryId}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
}

/** Susulkan pesan yang tersimpan tapi tidak sempat masuk antrean (Redis mati, worker terhenti). */
export async function requeueStuck(now = new Date()) {
  await prisma.notification.updateMany({
    where: {
      status: "queued",
      createdAt: { lt: new Date(now.getTime() - MAX_AGE_MS) },
    },
    data: {
      status: "failed",
      error: "Kedaluwarsa, tertahan lebih dari 24 jam",
    },
  });
  const stuck = await prisma.notification.findMany({
    where: {
      status: "queued",
      createdAt: { lt: new Date(now.getTime() - 60_000) },
    },
    select: { id: true },
    orderBy: { id: "asc" },
    take: 1000,
  });
  await enqueueMessages(stuck.map(({ id }) => id));
}

export async function deleteOldNotifications(now = new Date()) {
  const { count } = await prisma.notification.deleteMany({
    where: { createdAt: { lt: new Date(now.getTime() - 180 * DAY) } },
  });
  return count;
}
