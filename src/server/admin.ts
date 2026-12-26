import { redirect } from "next/navigation";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import {
  addDays,
  monthStart,
  periodRange,
  wibDay,
  wibMidnight,
} from "@/lib/period";
import { effectiveStatus, GRACE_DAYS } from "@/lib/subscription";
import { AuthError, requireRole } from "./auth";
import { adminDb } from "./db";
import { sendEmail } from "./email";
import { prisma } from "./prisma";

type AdminDb = Awaited<ReturnType<typeof adminDb>>;

/** Pintu masuk server action panel admin. */
export async function requireAdmin() {
  const user = await requireRole("super_admin");
  return { user, db: await adminDb() };
}

/** Untuk halaman: mengalihkan, bukan melempar error. */
export async function requireAdminPage() {
  try {
    return await requireAdmin();
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    redirect(error.code === "UNAUTHENTICATED" ? "/masuk" : "/app");
  }
}

/** Email ke semua admin LaundryKu. Gagal kirim tidak menggagalkan aksinya. */
export async function notifyAdmins(
  subject: string,
  text: string,
  path: string,
) {
  const admins = await prisma.user.findMany({
    where: { role: "super_admin", isActive: true },
    select: { email: true },
  });
  const url = new URL(path, process.env.BETTER_AUTH_URL).href;
  for (const { email } of admins) {
    await sendQuietly(email, subject, `${text}\n\n${url}`);
  }
}

export async function notifyOwners(
  laundryId: bigint,
  subject: string,
  text: string,
) {
  const owners = await prisma.user.findMany({
    where: { laundryId, role: "owner", isActive: true },
    select: { name: true, email: true },
  });
  const url = new URL("/app/subscription", process.env.BETTER_AUTH_URL).href;
  for (const { name, email } of owners) {
    await sendQuietly(email, subject, `Halo ${name},\n\n${text}\n\n${url}`);
  }
}

async function sendQuietly(to: string, subject: string, text: string) {
  try {
    await sendEmail({ to, subject, text });
  } catch (error) {
    console.error(`Email "${subject}" gagal dikirim:`, error);
  }
}

const SUBSCRIPTION = {
  orderBy: { endsAt: "desc" },
  take: 1,
  select: {
    status: true,
    endsAt: true,
    plan: { select: { id: true, name: true, priceMonthly: true } },
  },
} as const;

/** Semua laundry dengan langganan terbarunya. Jumlahnya ratusan, jadi disaring di memori. */
async function loadLaundries(db: AdminDb, now: Date) {
  const laundries = await db.laundry.findMany({
    where: { deletedAt: null },
    orderBy: { id: "desc" },
    select: {
      id: true,
      name: true,
      ownerName: true,
      phone: true,
      email: true,
      status: true,
      createdAt: true,
      subscriptions: SUBSCRIPTION,
      subscriptionPayments: {
        where: { status: "approved" },
        orderBy: { reviewedAt: "asc" },
        take: 1,
        select: { reviewedAt: true },
      },
    },
  });
  return laundries.map(
    ({ subscriptions: [current], subscriptionPayments, ...laundry }) => ({
      ...laundry,
      subscription: current && {
        ...current,
        status: effectiveStatus(current, now),
      },
      /** Pertama kali membayar; null jika belum pernah. */
      paidSince: subscriptionPayments[0]?.reviewedAt ?? null,
    }),
  );
}

/** Ringkasan F12. Laundry yang dinonaktifkan tidak dihitung sebagai aktif. */
export async function adminSummary(db: AdminDb, now = new Date()) {
  const laundries = await loadLaundries(db, now);
  const month = periodRange({
    from: monthStart(wibDay(now)),
    to: wibDay(now),
  });
  const pendingPayments = await db.subscriptionPayment.count({
    where: { status: "pending" },
  });

  let mrr = 0;
  let paying = 0;
  let trial = 0;
  let expired = 0;
  let lapsed = 0;
  let payingAtStart = 0;
  for (const { subscription, status, paidSince } of laundries) {
    if (!subscription) continue;
    const isOpen =
      status === "active" && ["active", "grace"].includes(subscription.status);
    if (status === "active" && subscription.status === "trial") trial++;
    if (["expired", "cancelled"].includes(subscription.status)) expired++;
    if (!paidSince) continue;
    if (isOpen) {
      paying++;
      mrr += Number(subscription.plan.priceMonthly);
    }
    const stoppedAt = subscription.endsAt.getTime() + GRACE_DAYS * 86_400_000;
    const stoppedThisMonth = !isOpen && stoppedAt >= month.gte.getTime();
    if (stoppedThisMonth) lapsed++;
    if (paidSince < month.gte && (isOpen || stoppedThisMonth)) payingAtStart++;
  }
  return {
    mrr,
    paying,
    trial,
    expired,
    pendingPayments,
    lapsed,
    /** Persen pelanggan berbayar di awal bulan yang berhenti; null jika belum ada. */
    churn: payingAtStart
      ? Math.round((Math.min(lapsed, payingAtStart) / payingAtStart) * 100)
      : null,
    endingSoon: laundries
      .filter(
        (l) =>
          l.status === "active" &&
          l.subscription &&
          ["trial", "active", "grace"].includes(l.subscription.status) &&
          l.subscription.endsAt < wibMidnight(addDays(wibDay(now), 8))!,
      )
      .sort(
        (a, b) =>
          a.subscription!.endsAt.getTime() - b.subscription!.endsAt.getTime(),
      )
      .slice(0, 10),
  };
}

export type LaundryFilter = SubscriptionStatus | "suspended" | "";

export async function listLaundries(
  db: AdminDb,
  { q, status }: { q: string; status: LaundryFilter },
  now = new Date(),
) {
  const all = await loadLaundries(db, now);
  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "").replace(/^0/, "");
  const filtered = all.filter(
    (l) =>
      (!needle ||
        [l.name, l.ownerName, l.email].some((v) =>
          v.toLowerCase().includes(needle),
        ) ||
        (digits.length >= 4 && l.phone.includes(digits))) &&
      (!status ||
        (status === "suspended"
          ? l.status === "suspended"
          : l.status === "active" && l.subscription?.status === status)),
  );
  return filtered;
}

/** Jumlah order bulan ini per laundry, tanpa yang batal. */
export async function ordersThisMonth(
  db: AdminDb,
  laundryIds: bigint[],
  now = new Date(),
) {
  const today = wibDay(now);
  const groups = await db.order.groupBy({
    by: ["laundryId"],
    where: {
      laundryId: { in: laundryIds },
      createdAt: periodRange({ from: monthStart(today), to: today }),
      deletedAt: null,
      status: { not: "cancelled" },
    },
    _count: true,
  });
  return new Map(groups.map((g) => [g.laundryId, g._count]));
}

export async function getLaundry(db: AdminDb, id: bigint, now = new Date()) {
  const laundry = await db.laundry.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      name: true,
      ownerName: true,
      phone: true,
      email: true,
      address: true,
      status: true,
      createdAt: true,
      subscriptions: SUBSCRIPTION,
      subscriptionPayments: {
        orderBy: { id: "desc" },
        take: 20,
        include: { plan: { select: { name: true } } },
      },
      users: {
        orderBy: [{ role: "asc" }, { id: "asc" }],
        select: {
          id: true,
          name: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
        },
      },
      activityLogs: {
        where: { action: { startsWith: "admin." } },
        orderBy: { id: "desc" },
        take: 20,
        include: { user: { select: { name: true } } },
      },
    },
  });
  if (!laundry) return null;
  const { subscriptions, ...rest } = laundry;
  const current = subscriptions[0];
  return {
    ...rest,
    subscription: current && {
      ...current,
      status: effectiveStatus(current, now),
    },
  };
}
