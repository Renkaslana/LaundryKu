import {
  ChevronRight,
  Circle,
  CircleAlert,
  CircleCheck,
  Plus,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { RevenueChart } from "@/components/app/revenue-chart";
import { Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { formatDate, formatQty, formatRupiah, UNIT_LABELS } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { isReadOnlyStatus } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { currentSubscription } from "@/server/plan";
import { getWaDevice, receivableSummary } from "@/server/queries";
import { dashboard, openOrderCounts, ordersToday } from "@/server/reports";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Beranda" };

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
          className="border-destructive/30 bg-destructive/5 mb-6 flex flex-wrap items-center gap-3 rounded-xl border p-4"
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
          className="bg-card mb-4 overflow-hidden rounded-xl border lg:grid lg:grid-cols-3 lg:divide-x"
        >
          <Revenue
            label="Omzet hari ini"
            amount={stats.revenue.today}
            href={`/app/reports?from=${stats.today}&to=${stats.today}`}
            isMain
          />
          <Revenue
            label="Minggu ini"
            amount={stats.revenue.week}
            href={`/app/reports?from=${stats.week}&to=${stats.today}`}
          />
          <Revenue
            label="Bulan ini"
            amount={stats.revenue.month}
            href="/app/reports"
          />
        </section>
      )}
      <div className="mb-6 grid grid-cols-3 gap-3 lg:grid-cols-[1fr_1fr_1fr_1.6fr] lg:gap-4">
        <Stat
          label="Masuk hari ini"
          value={today}
          href={`/app/orders?from=${wibDay(new Date())}`}
        />
        <Stat
          label="Diproses"
          value={
            (open.received ?? 0) + (open.washing ?? 0) + (open.ironing ?? 0)
          }
          href="/app/orders"
        />
        <Stat
          label="Siap diambil"
          value={open.done ?? 0}
          href="/app/orders?status=done"
        />
        <Stat
          label={`Piutang, ${receivable.count} order`}
          value={formatRupiah(receivable.amount)}
          href="/app/payments/receivables"
          className="col-span-3 lg:col-span-1"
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
          <ul className="bg-card divide-y overflow-hidden rounded-xl border">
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

/** Di HP: hari ini besar di atas, sisanya baris. Di layar lebar: tiga kolom setara. */
function Revenue({
  label,
  amount,
  href,
  isMain = false,
}: {
  label: string;
  amount: number;
  href: string;
  isMain?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "hover:bg-secondary block p-4 tabular-nums",
        !isMain &&
          "max-lg:flex max-lg:items-baseline max-lg:justify-between max-lg:border-t max-lg:py-3",
      )}
    >
      <span className="text-muted-foreground block text-sm">{label}</span>
      <span
        className={cn(
          "block font-bold lg:text-2xl",
          isMain ? "text-3xl" : "text-lg",
        )}
      >
        {formatRupiah(amount)}
      </span>
    </Link>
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

function Stat({
  label,
  value,
  href,
  className,
}: {
  label: string;
  value: number | string;
  href: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "bg-card hover:bg-secondary flex flex-col justify-between rounded-xl border p-3 sm:p-4",
        className,
      )}
    >
      <span className="text-muted-foreground block text-sm">{label}</span>
      <span className="block text-2xl font-bold tabular-nums">{value}</span>
    </Link>
  );
}
