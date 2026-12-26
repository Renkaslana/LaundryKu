import {
  ChevronRight,
  Circle,
  CircleAlert,
  Clock,
  HandCoins,
  PackageCheck,
  Plus,
  Tags,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Panel, type Task, TaskList } from "@/components/app/home-panel";
import { HomeSearch } from "@/components/app/home-search";
import { ORDER_COLUMNS } from "@/components/app/order-columns";
import { PageHeader } from "@/components/app/page-header";
import { RevenueChart } from "@/components/app/revenue-chart";
import { UserMenu } from "@/components/app/user-menu";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatStrip } from "@/components/ui/stat-strip";
import {
  formatLongDate,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { NO_FILTERS, ordersHref } from "@/lib/order-list";
import { STATUS_LABELS } from "@/lib/order-status";
import { wibDay } from "@/lib/period";
import { isReadOnlyStatus } from "@/lib/subscription";
import { attention, QUEUE_SIZE, workQueue } from "@/server/home";
import { currentSubscription } from "@/server/plan";
import { getWaDevice, receivableSummary } from "@/server/queries";
import { dashboard, openOrderCounts, ordersToday } from "@/server/reports";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Beranda" };

const STAGES = ["received", "washing", "ironing", "done"] as const;

/** Dasbor (F9). Pemilik melihat uang dulu, kasir melihat pekerjaannya, tanpa omzet (§6). */
export default async function HomePage() {
  const { db, user, laundryId } = await requireTenantPage("owner", "cashier");
  const isOwner = user.role === "owner";
  const now = new Date();
  const [
    laundry,
    services,
    open,
    today,
    receivable,
    subscription,
    device,
    todo,
    stats,
    queue,
  ] = await Promise.all([
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
    db.service.count({ where: { isActive: true } }),
    openOrderCounts(db),
    ordersToday(db, now),
    receivableSummary(db),
    currentSubscription(db),
    getWaDevice(db),
    attention(db, now),
    isOwner ? dashboard(db, now) : null,
    isOwner ? null : workQueue(db, now),
  ]);
  if (isOwner && !laundry.onboardedAt) redirect("/app/onboarding");

  const canCreate = services > 0 && !isReadOnlyStatus(subscription?.status);
  const inProgress =
    (open.received ?? 0) + (open.washing ?? 0) + (open.ironing ?? 0);

  const setup = [
    {
      done: Boolean(laundry.address),
      label: "Lengkapi profil laundry",
      href: "/app/settings/profile",
    },
    {
      done: services > 0,
      label: "Tambahkan layanan & harga",
      href: "/app/services",
    },
    {
      done: Boolean(laundry.qrisPath || laundry.bankAccountNumber),
      label: "Isi QRIS atau rekening",
      href: "/app/settings/payment",
    },
  ];
  const unfinished = isOwner ? setup.filter((item) => !item.done) : [];

  const tasks: Task[] = [];
  if (device?.status === "disconnected") {
    tasks.push({
      icon: CircleAlert,
      ink: "text-destructive",
      title: "WhatsApp terputus",
      text: `Pelanggan tidak menerima pesan otomatis.${isOwner ? "" : " Beri tahu pemilik."}`,
      action: isOwner
        ? {
            href: "/app/settings/whatsapp",
            label: "Hubungkan",
            name: "Hubungkan WhatsApp lagi",
          }
        : undefined,
    });
  }
  if (todo.late.count > 0) {
    tasks.push({
      icon: Clock,
      ink: "text-destructive",
      title: `${todo.late.count} order lewat estimasi`,
      text: todo.late.text,
      action: {
        href: ordersHref({ ...NO_FILTERS, late: "1" }),
        label: "Buka",
        name: "Buka order yang lewat estimasi",
      },
    });
  }
  if (todo.waiting.count > 0) {
    tasks.push({
      icon: PackageCheck,
      ink: "text-status-done",
      title: `${todo.waiting.count} cucian menunggu diambil`,
      text: todo.waiting.text,
      action: {
        href: ordersHref({ ...NO_FILTERS, status: "done" }),
        label: "Lihat",
        name: "Lihat cucian yang menunggu diambil",
      },
    });
  }
  if (receivable.count > 0) {
    tasks.push({
      icon: HandCoins,
      ink: "text-payment-partial",
      title: `${receivable.count} order belum lunas, ${formatRupiah(receivable.amount)}`,
      text: todo.largest
        ? `Terbesar: ${todo.largest.name} ${formatRupiah(todo.largest.amount)}`
        : "",
      action: {
        href: "/app/payments/receivables",
        label: "Tagih",
        name: "Tagih order yang belum lunas",
      },
    });
  }

  const createButton = (
    <Button asChild>
      <Link href="/app/orders/create">
        <Plus aria-hidden />
        Order baru
      </Link>
    </Button>
  );

  const stages = (
    <StatStrip
      compact
      label="Cucian per tahap"
      items={STAGES.map((status) => ({
        label: STATUS_LABELS[status],
        value: open[status] ?? 0,
        href: ordersHref({ ...NO_FILTERS, status }),
      }))}
    />
  );
  const todoPanel = (
    <Panel title="Perlu ditangani">
      {tasks.length > 0 ? (
        <TaskList tasks={tasks} compact={!isOwner} />
      ) : (
        <p className="text-muted-foreground px-4 py-4 lg:px-5">
          Semua cucian sesuai jadwal.
        </p>
      )}
    </Panel>
  );

  return (
    <>
      <PageHeader
        title="Beranda"
        description={
          <>
            {formatLongDate(now)}.{" "}
            {today > 0 ? (
              <Link
                href={ordersHref({
                  ...NO_FILTERS,
                  status: "all",
                  from: wibDay(now),
                })}
                className="text-primary-strong focus-visible:ring-ring/50 -my-2.5 inline-block rounded-sm py-2.5 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
              >
                {today} order masuk hari ini
              </Link>
            ) : (
              "Belum ada order masuk"
            )}
          </>
        }
        action={
          <>
            {canCreate && <div className="max-md:hidden">{createButton}</div>}
            <UserMenu
              name={user.name}
              role={isOwner ? "Pemilik" : "Kasir"}
              variant="avatar"
              className="md:hidden"
            />
          </>
        }
      />
      <div className="space-y-3 md:space-y-4">
        {unfinished.length > 0 && (
          <Panel
            title="Siapkan laundry Anda"
            note={`${setup.length - unfinished.length} dari ${setup.length} langkah selesai`}
          >
            <ul className="divide-y">
              {unfinished.map(({ label, href }) => (
                <li key={label}>
                  <Link
                    href={href}
                    className="hover:bg-secondary/70 focus-visible:ring-ring/50 flex min-h-13 items-center gap-3 px-4 font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-inset lg:px-5"
                  >
                    <Circle
                      className="text-muted-foreground size-5 shrink-0"
                      aria-hidden
                    />
                    {label}
                    <ChevronRight
                      className="text-muted-foreground ml-auto size-4 shrink-0"
                      aria-hidden
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {stats ? (
          <>
            <StatStrip
              label="Uang masuk"
              items={[
                {
                  label: "Uang masuk hari ini",
                  value: formatRupiah(stats.revenue.today),
                  href: `/app/reports?from=${stats.today}&to=${stats.today}`,
                  hero: true,
                },
                {
                  label: "Minggu ini",
                  value: formatRupiah(stats.revenue.week),
                  href: `/app/reports?from=${stats.week}&to=${stats.today}`,
                },
                {
                  label: "Bulan ini",
                  value: formatRupiah(stats.revenue.month),
                  href: "/app/reports",
                },
              ]}
            />
            {stages}
            <div className="grid items-start gap-3 md:gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              {todoPanel}
              <Panel
                title="Layanan terlaris"
                note="30 hari terakhir, menurut nilai order"
              >
                {stats.topServices.length === 0 ? (
                  <p className="text-muted-foreground px-4 py-4 lg:px-5">
                    Belum ada order.
                  </p>
                ) : (
                  <ol className="divide-y tabular-nums">
                    {stats.topServices.map((service) => (
                      <li
                        key={service.id}
                        className="flex justify-between gap-3 px-4 py-3 lg:px-5"
                      >
                        <span className="min-w-0 break-words">
                          {service.name}{" "}
                          <span className="text-muted-foreground text-sm whitespace-nowrap">
                            {formatQty(service.qty)} {UNIT_LABELS[service.unit]}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold">
                          {formatRupiah(service.amount)}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </Panel>
            </div>
            <Panel title="Omzet 30 hari terakhir">
              <div className="px-4 pt-4 pb-2 lg:px-5">
                <RevenueChart points={stats.chart} />
              </div>
            </Panel>
          </>
        ) : (
          <>
            <HomeSearch />
            {stages}
            {todoPanel}
            <section aria-labelledby="antrean" className="space-y-3 pt-2">
              <div className="flex min-h-11 items-center justify-between gap-3">
                <h2 id="antrean" className="font-bold">
                  Kerjakan berikutnya
                </h2>
                {inProgress > QUEUE_SIZE && (
                  <Button asChild variant="link" className="-mr-3">
                    <Link href="/app/orders">Lihat semua {inProgress}</Link>
                  </Button>
                )}
              </div>
              <DataList
                label="Kerjakan berikutnya"
                columns={ORDER_COLUMNS}
                rows={queue ?? []}
                rowKey={(order) => order.id}
                hrefFor={(order) => `/app/orders/${order.id}`}
                empty={
                  <EmptyState
                    framed={false}
                    title="Tidak ada cucian yang perlu dikerjakan"
                    action={canCreate && createButton}
                  >
                    Order baru akan muncul di sini, estimasi terdekat paling
                    atas.
                  </EmptyState>
                }
              />
            </section>
            {/* Menu bawah kasir berisi Piutang, jadi Layanan dibuka dari sini. */}
            <Link
              href="/app/services"
              className="bg-card shadow-card focus-visible:ring-ring/50 flex min-h-13 items-center gap-3 rounded-xl border px-4 font-semibold outline-none focus-visible:ring-[3px] md:hidden"
            >
              <Tags
                className="text-muted-foreground size-5 shrink-0"
                aria-hidden
              />
              Daftar layanan dan harga
              <ChevronRight
                className="text-muted-foreground ml-auto size-4 shrink-0"
                aria-hidden
              />
            </Link>
          </>
        )}
      </div>
    </>
  );
}
