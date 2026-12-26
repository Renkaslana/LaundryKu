import { formatDate } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { GRACE_DAYS } from "@/lib/subscription";
import { sendEmail } from "../email";
import { tenantDb } from "../db";
import { prisma } from "../prisma";
import { enqueueMessages } from "../queue";

const DAY = 86_400_000;

/** Samakan kolom status dengan tanggalnya. Akses tidak bergantung pada ini (effectiveStatus). */
export async function syncSubscriptions(now = new Date()) {
  const graceStart = new Date(now.getTime() - GRACE_DAYS * DAY);
  await prisma.subscription.updateMany({
    where: {
      status: { in: ["trial", "active", "grace"] },
      endsAt: { lte: graceStart },
    },
    data: { status: "expired" },
  });
  await prisma.subscription.updateMany({
    where: {
      status: { in: ["trial", "active"] },
      endsAt: { lte: now, gt: graceStart },
    },
    data: { status: "grace" },
  });
}

/**
 * H-7, H-3, dan H-0 (F11). Dihitung sebagai "sudah lewat batas", jadi pengingat yang terlewat
 * karena worker mati menyusul keesokan harinya, dan tidak pernah terkirim dua kali.
 */
export function reminderFor(daysLeft: number) {
  if (daysLeft < 0) return undefined;
  return [0, 3, 7].find((step) => daysLeft <= step);
}

export async function sendSubscriptionReminders(now = new Date()) {
  const today = wibDay(now);
  const subscriptions = await prisma.subscription.findMany({
    where: {
      status: { in: ["trial", "active", "grace"] },
      endsAt: {
        gte: new Date(now.getTime() - DAY),
        lt: new Date(now.getTime() + 9 * DAY),
      },
      laundry: {
        deletedAt: null,
        status: "active",
        // Email yang belum diverifikasi bisa jadi milik orang lain.
        users: { some: { role: "owner", isActive: true, emailVerified: true } },
      },
    },
    include: {
      laundry: {
        select: {
          name: true,
          phone: true,
          users: {
            where: { role: "owner", isActive: true, emailVerified: true },
            select: { name: true, email: true, phone: true },
          },
        },
      },
    },
  });
  const url = new URL("/app/subscription", process.env.BETTER_AUTH_URL).href;
  const messageIds: bigint[] = [];
  let count = 0;
  for (const {
    id,
    laundryId,
    endsAt,
    lastReminder,
    laundry,
  } of subscriptions) {
    const step = reminderFor(daysBetween(today, wibDay(endsAt)));
    if (step === undefined) continue;
    if (lastReminder !== null && lastReminder <= step) continue;
    try {
      const created = await tenantDb(laundryId).$transaction(async (tx) => {
        // Diklaim dulu: worker lain yang berjalan bersamaan mendapat count 0.
        const claimed = await tx.subscription.updateMany({
          where: { id, lastReminder, endsAt },
          data: { lastReminder: step },
        });
        if (claimed.count === 0) return null;
        if (!process.env.PLATFORM_WA_TOKEN) return [];
        const phones = laundry.users.map((u) => u.phone ?? laundry.phone);
        const rows = await tx.notification.createManyAndReturn({
          select: { id: true },
          data: [...new Set(phones)].map((customerPhone) => ({
            customerPhone,
            event: "subscription_reminder" as const,
            body: `Langganan LaundryKu untuk ${laundry.name} berakhir ${formatDate(endsAt)}. Perpanjang: ${url}`,
          })),
        });
        return rows.map((row) => row.id);
      });
      if (!created) continue;
      count++;
      messageIds.push(...created);
      for (const { name, email } of laundry.users) {
        await sendEmail({
          to: email,
          subject:
            step === 0
              ? "Langganan LaundryKu berakhir hari ini"
              : `Langganan LaundryKu berakhir ${formatDate(endsAt)}`,
          text: `Halo ${name},\n\nLangganan LaundryKu untuk ${laundry.name} berakhir ${formatDate(endsAt)}. Setelah lewat ${GRACE_DAYS} hari, data hanya bisa dilihat dan order baru tidak bisa dicatat.\n\nPerpanjang di sini:\n${url}`,
        });
      }
    } catch (error) {
      console.error(`Pengingat langganan laundry ${laundryId}:`, error);
    }
  }
  await enqueueMessages(messageIds);
  return count;
}
