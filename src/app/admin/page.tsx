import type { Metadata } from "next";
import Link from "next/link";
import { LaundryRow } from "@/components/admin/laundry-row";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { adminSummary, requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const { db } = await requireAdminPage();
  const now = new Date();
  const summary = await adminSummary(db, now);
  const facts = [
    { label: "Berlangganan", value: summary.paying },
    { label: "Masa coba", value: summary.trial },
    { label: "Habis", value: summary.expired },
    {
      label: "Berhenti bulan ini",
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
        <div className="bg-card mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
          <p className="font-medium">
            {summary.pendingPayments} bukti bayar menunggu diperiksa
          </p>
          <Button asChild>
            <Link href="/admin/subscription-payments">Periksa</Link>
          </Button>
        </div>
      )}
      <div className="bg-card mb-8 rounded-xl border tabular-nums">
        <div className="p-4 sm:p-6">
          <p className="text-muted-foreground text-sm">
            Pendapatan bulanan berulang (MRR)
          </p>
          <p className="text-3xl font-bold">{formatRupiah(summary.mrr)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-4 border-t p-4 sm:grid-cols-4 sm:p-6">
          {facts.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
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
          <ul className="bg-card divide-y overflow-hidden rounded-xl border">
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
