import { CalendarX, Gift, Store, UserMinus, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ComponentProps } from "react";
import { LaundryRow } from "@/components/admin/laundry-row";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { formatRupiah } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { adminSummary, requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const { db } = await requireAdminPage();
  const now = new Date();
  const summary = await adminSummary(db, now);
  const facts: ComponentProps<typeof StatCard>[] = [
    {
      label: "Berlangganan",
      value: summary.paying,
      icon: Store,
      tone: "green",
    },
    { label: "Masa coba", value: summary.trial, icon: Gift, tone: "teal" },
    { label: "Habis", value: summary.expired, icon: CalendarX, tone: "amber" },
    {
      label: "Berhenti bulan ini",
      icon: UserMinus,
      tone: "rose",
      value:
        summary.churn === null
          ? summary.lapsed
          : `${summary.lapsed} (${summary.churn}%)`,
    },
  ];
  const daysLeft = (endsAt: Date) => {
    const days = daysBetween(wibDay(now), wibDay(endsAt));
    return days < 0
      ? `lewat ${-days} hari`
      : days === 0
        ? "hari ini"
        : `${days} hari lagi`;
  };

  return (
    <>
      <PageHeader title="Ringkasan" />
      {summary.pendingPayments > 0 && (
        <div className="bg-card shadow-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <p className="font-medium">
            {summary.pendingPayments} bukti bayar menunggu diperiksa
          </p>
          <Button asChild>
            <Link href="/admin/subscription-payments">Periksa</Link>
          </Button>
        </div>
      )}
      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          label="Pendapatan bulanan berulang (MRR)"
          value={formatRupiah(summary.mrr)}
          icon={Wallet}
          tone="blue"
          size="large"
          className="col-span-2 lg:col-span-4"
        />
        {facts.map((fact) => (
          <StatCard key={fact.label} {...fact} />
        ))}
      </div>
      <section aria-labelledby="ending">
        <h2 id="ending" className="mb-3 font-semibold">
          Berakhir dalam 7 hari
        </h2>
        {summary.endingSoon.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Tidak ada langganan yang akan berakhir.
          </p>
        ) : (
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
            {summary.endingSoon.map((laundry) => (
              <LaundryRow
                key={String(laundry.id)}
                laundry={laundry}
                note={daysLeft(laundry.subscription!.endsAt)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
