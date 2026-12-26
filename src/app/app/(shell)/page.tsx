import {
  CalendarDays,
  ChartColumn,
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  HandCoins,
  Inbox,
  Plus,
  Wallet,
  WashingMachine,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { RevenueChart } from "@/components/app/revenue-chart";
import { Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { formatDate, formatQty, formatRupiah, UNIT_LABELS } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { getWaDevice, receivableSummary } from "@/server/queries";
import { dashboard, openOrderCounts, ordersToday } from "@/server/reports";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Beranda" };

/** Nominal jutaan harus muat di setengah layar 360 px. */
const LONG_AMOUNT = "max-sm:[&_.text-2xl]:text-lg";

/** Dasbor (F9). Kasir melihat versi ringkas tanpa omzet (§6). */
export default async function HomePage() {
  const { db, user, laundryId } = await requireTenantPage("owner", "cashier");
  const isOwner = user.role === "owner";
  const [
    laundry,
    services,
    open,
    today,
    receivable,
    subscription,
    device,
    stats,
  ] = await Promise.all([
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
    db.service.count({ where: { isActive: true } }),
    openOrderCounts(db),
    ordersToday(db),
    receivableSummary(db),
    currentSubscription(db),
    getWaDevice(db),
    isOwner ? dashboard(db) : null,
  ]);
  if (isOwner && !laundry.onboardedAt) redirect("/app/onboarding");

  const checklist = [
    {
      done: Boolean(laundry.address),
      label: "Lengkapi profil laundry",
      href: "/app/settings",
    },
    {
      done: services > 0,
      label: "Tambahkan layanan & harga",
      href: "/app/services",
    },
    {
      done: Boolean(laundry.qrisPath || laundry.bankAccountNumber),
      label: "Isi QRIS atau rekening",
      href: "/app/settings",
    },
    {
      done: device !== null,
      label: "Hubungkan WhatsApp",
      href: "/app/settings/whatsapp",
    },
  ];

  return (
    <>
      <PageHeader
        title={laundry.name}
        description={
          isOwner && subscription ? subscriptionText(subscription) : undefined
        }
        action={
          services > 0 &&
          !isReadOnlyStatus(subscription?.status) && (
            <Button asChild>
              <Link href="/app/orders/create">
                <Plus aria-hidden />
                Order baru
              </Link>
            </Button>
          )
        }
      />
      {device?.status === "disconnected" && (
        <div
          role="alert"
          className="border-destructive/30 bg-status-cancelled-soft mb-6 flex flex-wrap items-center gap-3 rounded-xl border p-4"
        >
          <CircleAlert
            className="text-destructive size-5 shrink-0"
            aria-hidden
          />
          <p className="min-w-0 flex-1 basis-56">
            <span className="font-semibold">WhatsApp terputus.</span> Pelanggan
            tidak menerima pesan otomatis.
            {!isOwner && " Beri tahu pemilik."}
          </p>
          {isOwner && (
            <Button asChild variant="outline">
              <Link href="/app/settings/whatsapp">Hubungkan lagi</Link>
            </Button>
          )}
        </div>
      )}
      {stats && (
        <section
          aria-label="Omzet"
          className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4"
        >
          <StatCard
            label="Omzet hari ini"
            value={formatRupiah(stats.revenue.today)}
            icon={Wallet}
            tone="blue"
            size="large"
            href={`/app/reports?from=${stats.today}&to=${stats.today}`}
            className="col-span-2 lg:col-span-1"
          />
          <StatCard
            label="Minggu ini"
            value={formatRupiah(stats.revenue.week)}
            icon={CalendarDays}
            tone="teal"
            href={`/app/reports?from=${stats.week}&to=${stats.today}`}
            className={LONG_AMOUNT}
          />
          <StatCard
            label="Bulan ini"
            value={formatRupiah(stats.revenue.month)}
            icon={ChartColumn}
            tone="violet"
            href="/app/reports"
            className={LONG_AMOUNT}
          />
        </section>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          label="Masuk hari ini"
          value={today}
          icon={Inbox}
          tone="blue"
          href={`/app/orders?from=${wibDay(new Date())}`}
        />
        <StatCard
          label="Diproses"
          value={
            (open.received ?? 0) + (open.washing ?? 0) + (open.ironing ?? 0)
          }
          icon={WashingMachine}
          tone="violet"
          href="/app/orders"
        />
        <StatCard
          label="Siap diambil"
          value={open.done ?? 0}
          icon={CircleCheck}
          tone="green"
          href="/app/orders?status=done"
        />
        <StatCard
          label={`Piutang, ${receivable.count} order`}
          value={formatRupiah(receivable.amount)}
          icon={HandCoins}
          tone="amber"
          href="/app/payments/receivables"
          className={LONG_AMOUNT}
        />
      </div>
      {stats && (
        <div className="mb-6 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
          <Section title="Omzet 30 hari terakhir">
            <RevenueChart points={stats.chart} />
          </Section>
          <Section
            title="Layanan terlaris"
            description="30 hari terakhir, menurut nilai order"
          >
            {stats.topServices.length === 0 ? (
              <p className="text-muted-foreground text-sm">Belum ada order.</p>
            ) : (
              <ol className="space-y-4 tabular-nums">
                {stats.topServices.map((service) => (
                  <li key={service.id}>
                    <span className="flex justify-between gap-3">
                      <span className="min-w-0 font-medium break-words">
                        {service.name}
                      </span>
                      <span className="shrink-0">
                        {formatRupiah(service.amount)}
                      </span>
                    </span>
                    <span className="text-muted-foreground text-sm">
                      {formatQty(service.qty)} {UNIT_LABELS[service.unit]}
                    </span>
                    <span
                      className="bg-primary mt-1 block h-2 rounded-r-[4px]"
                      style={{
                        width: `${(service.amount / (stats.topServices[0]!.amount || 1)) * 100}%`,
                      }}
                      aria-hidden
                    />
                  </li>
                ))}
              </ol>
            )}
          </Section>
        </div>
      )}
      {isOwner && checklist.some((item) => !item.done) && (
        <section aria-labelledby="checklist">
          <h2 id="checklist" className="mb-3 font-semibold">
            Siapkan laundry Anda
          </h2>
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
            {checklist.map(({ done, label, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="hover:bg-secondary flex min-h-14 items-center gap-3 px-4"
                >
                  {done ? (
                    <CircleCheck className="text-success size-5" aria-hidden />
                  ) : (
                    <Circle
                      className="text-muted-foreground size-5"
                      aria-hidden
                    />
                  )}
                  <span className={done ? "text-muted-foreground" : ""}>
                    {label}
                    {done && <span className="sr-only"> (selesai)</span>}
                  </span>
                  <ChevronRight
                    className="text-muted-foreground ml-auto size-4"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function subscriptionText({
  status,
  endsAt,
  plan,
}: NonNullable<Awaited<ReturnType<typeof currentSubscription>>>) {
  const name = status === "trial" ? "Masa coba gratis" : `Paket ${plan.name}`;
  const days = daysBetween(wibDay(new Date()), wibDay(endsAt));
  if (days < 0) return `${name} berakhir ${formatDate(endsAt)}`;
  return days === 0 ? `${name}, hari terakhir` : `${name}, ${days} hari lagi`;
}
