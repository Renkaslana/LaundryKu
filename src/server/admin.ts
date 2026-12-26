import { redirect } from "next/navigation";
import {
  daysLeftText,
  type LaundryFilters,
  laundryState,
  type LaundryView,
} from "@/lib/laundry-list";
import { daysBetween, monthStart, periodRange, wibDay } from "@/lib/period";
import { effectiveStatus, GRACE_DAYS, renewedEnd } from "@/lib/subscription";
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
  path = "/app/subscription",
) {
  const owners = await prisma.user.findMany({
    // Email yang belum diverifikasi bisa jadi milik orang lain.
    where: { laundryId, role: "owner", isActive: true, emailVerified: true },
    select: { name: true, email: true },
  });
  const url = new URL(path, process.env.BETTER_AUTH_URL).href;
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
        where: { status: { in: ["approved", "pending"] } },
        orderBy: { reviewedAt: "asc" },
        select: { status: true, reviewedAt: true },
      },
      users: {
        where: { role: "owner", emailVerified: true },
        take: 1,
        select: { id: true },
      },
      waDevice: { select: { status: true } },
    },
  });
  const today = wibDay(now);
  return laundries.map(
    ({
      subscriptions: [current],
      subscriptionPayments,
      users,
      waDevice,
      ...laundry
    }) => {
      const subscription = current && {
        ...current,
        status: effectiveStatus(current, now),
      };
      /** Pertama kali membayar; null jika belum pernah. */
      const paidSince =
        subscriptionPayments.find((p) => p.status === "approved")?.reviewedAt ??
        null;
      const pending = subscriptionPayments.some((p) => p.status === "pending");
      const state = laundryState({
        suspended: laundry.status === "suspended",
        verified: users.length > 0,
        status: subscription?.status,
        paid: paidSince !== null,
      });
      const inUse = state === "trial" || state === "active";
      const daysLeft = subscription
        ? daysBetween(today, wibDay(subscription.endsAt))
        : null;
      const endingSoon = inUse && daysLeft !== null && daysLeft <= 7;
      return {
        ...laundry,
        subscription,
        paidSince,
        pending,
        state,
        daysLeft,
        endingSoon,
        /** Alasan laundry ini perlu dilihat admin. */
        attention: [
          pending && "Bukti bayar menunggu",
          endingSoon && `Berakhir ${daysLeftText(daysLeft)}`,
          inUse &&
            waDevice?.status === "disconnected" &&
            "WhatsApp otomatis terputus",
        ].filter((note) => note !== false),
      };
    },
  );
}
export type AdminLaundry = Awaited<ReturnType<typeof loadLaundries>>[number];

const countViews = (laundries: AdminLaundry[]) => {
  const counts: Record<LaundryView, number> = {
    "": laundries.length,
    attention: laundries.filter((l) => l.attention.length > 0).length,
    trial: 0,
    active: 0,
    expired: 0,
    unverified: 0,
    suspended: 0,
  };
  for (const { state } of laundries) counts[state]++;
  return counts;
};

const byEnd = (a: AdminLaundry, b: AdminLaundry) =>
  (a.subscription?.endsAt.getTime() ?? 0) -
  (b.subscription?.endsAt.getTime() ?? 0);

/** Ringkasan F12. Laundry yang dinonaktifkan atau belum verifikasi email tidak dihitung. */
export async function adminSummary(db: AdminDb, now = new Date()) {
  const month = periodRange({
    from: monthStart(wibDay(now)),
    to: wibDay(now),
  });
  const [laundries, received, pendingPayments] = await Promise.all([
    loadLaundries(db, now),
    db.subscriptionPayment.aggregate({
      where: { status: "approved", reviewedAt: month },
      _sum: { amount: true },
      _count: true,
    }),
    db.subscriptionPayment.count({ where: { status: "pending" } }),
  ]);
  const counts = countViews(laundries);

  let mrr = 0;
  let paying = 0;
  let lapsed = 0;
  let payingAtStart = 0;
  for (const { subscription, state, paidSince, pending } of laundries) {
    if (!subscription || !paidSince) continue;
    const isOpen = state === "active";
    if (isOpen) {
      paying++;
      mrr += Number(subscription.plan.priceMonthly);
    }
    const stoppedAt = subscription.endsAt.getTime() + GRACE_DAYS * 86_400_000;
    // Yang buktinya masih diperiksa belum tentu berhenti.
    const stoppedThisMonth =
      !isOpen && !pending && stoppedAt >= month.gte.getTime();
    if (stoppedThisMonth) lapsed++;
    if (paidSince < month.gte && (isOpen || stoppedThisMonth)) payingAtStart++;
  }
  return {
    counts,
    /** Uang langganan yang bukti bayarnya diterima bulan ini. */
    received: Number(received._sum.amount ?? 0),
    receivedCount: received._count,
    mrr,
    paying,
    pendingPayments,
    lapsed,
    /** Pelanggan berbayar di awal bulan, pembanding `lapsed`. */
    payingAtStart,
    disconnected: laundries.filter((l) =>
      l.attention.some((note) => note.startsWith("WhatsApp")),
    ).length,
    newThisMonth: laundries.filter(
      (l) => l.state !== "unverified" && l.createdAt >= month.gte,
    ).length,
    endingSoon: laundries
      .filter((l) => l.endingSoon)
      .sort(byEnd)
      .slice(0, 10),
  };
}

const PAGE_SIZE = 20;

export async function listLaundries(
  db: AdminDb,
  { q, view, sort }: LaundryFilters,
  requestedPage = 1,
  now = new Date(),
) {
  const all = await loadLaundries(db, now);
  const needle = q.toLowerCase();
  const digits = q.replace(/\D/g, "").replace(/^0/, "");
  const found = all.filter(
    (l) =>
      !needle ||
      [l.name, l.ownerName, l.email].some((v) =>
        v.toLowerCase().includes(needle),
      ) ||
      (digits.length >= 4 && l.phone.includes(digits)),
  );
  const matching = found.filter(
    (l) =>
      !view ||
      (view === "attention" ? l.attention.length > 0 : l.state === view),
  );
  const orders = await ordersThisMonth(
    db,
    matching.map((l) => l.id),
    now,
  );
  const rows = matching.map((l) => ({ ...l, orders: orders.get(l.id) ?? 0 }));
  if (sort === "orders") rows.sort((a, b) => b.orders - a.orders);
  // Yang masih berjalan dulu, dari yang paling dekat; yang sudah lama habis di belakang.
  if (sort === "ends") {
    const isOver = (l: AdminLaundry) => Number(l.state === "expired");
    rows.sort((a, b) => isOver(a) - isOver(b) || byEnd(a, b));
  }
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.trunc(requestedPage) || 1));
  return {
    rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    /** Menurut pencarian, supaya terlihat jika yang dicari ada di tab lain. */
    counts: countViews(found),
    total: rows.length,
    page,
    pageCount,
  };
}

const PAYMENT_INCLUDE = {
  plan: { select: { name: true, priceMonthly: true } },
  laundry: {
    select: { name: true, status: true, subscriptions: SUBSCRIPTION },
  },
  reviewedBy: { select: { name: true } },
} as const;

/** Bukti yang menunggu, dengan akibatnya jika diterima (hitungannya sama dengan approvePayment). */
export async function pendingPayments(db: AdminDb, now = new Date()) {
  const payments = await db.subscriptionPayment.findMany({
    where: { status: "pending" },
    orderBy: { id: "asc" }, // yang paling lama menunggu di atas
    include: PAYMENT_INCLUDE,
  });
  return payments.map(({ laundry, ...payment }) => {
    const current = laundry.subscriptions[0]!;
    return {
      ...payment,
      laundry,
      current: { ...current, status: effectiveStatus(current, now) },
      endsAt: renewedEnd({
        status: current.status,
        endsAt: current.endsAt,
        oldPrice: Number(current.plan.priceMonthly),
        newPrice: Number(payment.plan.priceMonthly),
        months: payment.months,
        now,
      }),
    };
  });
}

export async function reviewedPayments(
  db: AdminDb,
  status: "approved" | "rejected",
  requestedPage = 1,
) {
  const where = { status };
  const total = await db.subscriptionPayment.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, Math.trunc(requestedPage) || 1));
  const rows = await db.subscriptionPayment.findMany({
    where,
    orderBy: [{ reviewedAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: PAYMENT_INCLUDE,
  });
  return { rows, page, pageCount };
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
      onboardedAt: true,
      subscriptions: SUBSCRIPTION,
      waDevice: { select: { status: true, lastCheckedAt: true } },
      orders: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { createdAt: true },
      },
      _count: {
        select: {
          services: { where: { isActive: true } },
          subscriptionPayments: { where: { status: "approved" } },
        },
      },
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
          emailVerified: true,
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
  const { subscriptions, orders, _count, ...rest } = laundry;
  const current = subscriptions[0];
  const subscription = current && {
    ...current,
    status: effectiveStatus(current, now),
  };
  const paid = _count.subscriptionPayments > 0;
  return {
    ...rest,
    subscription,
    paid,
    activeServices: _count.services,
    /** Isi order tidak dibaca admin, hanya kapan terakhir dipakai. */
    lastOrderAt: orders[0]?.createdAt ?? null,
    state: laundryState({
      suspended: laundry.status === "suspended",
      verified: laundry.users.some(
        (u) => u.role === "owner" && u.emailVerified,
      ),
      status: subscription?.status,
      paid,
    }),
  };
}
