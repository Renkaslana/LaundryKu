import { prisma } from "./prisma";

const TRIAL_DAYS = 30;

export function trialPeriod(now = new Date()) {
  const endsAt = new Date(now.getTime() + TRIAL_DAYS * 86_400_000);
  return {
    status: "trial" as const,
    startsAt: now,
    endsAt,
    trialEndsAt: endsAt,
  };
}

/**
 * Masa coba dihitung sejak email diverifikasi (§7.1), bukan sejak mendaftar. Langganan yang sudah
 * diubah admin (`endsAt` tidak lagi sama dengan `trialEndsAt`) dibiarkan.
 */
export async function startTrial(ownerId: bigint, now = new Date()) {
  await prisma.subscription.updateMany({
    where: {
      laundry: { users: { some: { id: ownerId, role: "owner" } } },
      endsAt: { equals: prisma.subscription.fields.trialEndsAt },
    },
    data: { ...trialPeriod(now), lastReminder: null },
  });
}
