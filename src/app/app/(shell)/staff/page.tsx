import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { AddCashierButton } from "@/components/app/staff-forms";
import { formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { cashierLimit, currentSubscription } from "@/server/plan";
import { listCashiers, visibleEmail } from "@/server/staff";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Karyawan" };

export default async function StaffPage() {
  const { db } = await requireTenantPage("owner");
  const [cashiers, subscription] = await Promise.all([
    listCashiers(db),
    currentSubscription(db),
  ]);
  const limit = cashierLimit(subscription);
  const active = cashiers.filter((c) => c.isActive).length;
  const isFull = limit !== null && active >= limit;

  if (cashiers.length === 0) {
    return (
      <>
        <PageHeader title="Karyawan" />
        <EmptyState
          title="Belum ada kasir"
          action={isFull ? undefined : <AddCashierButton />}
        >
          Beri kasir akun sendiri supaya order dan pembayaran tercatat atas
          namanya. Kasir tidak bisa melihat laporan dan pengaturan.
        </EmptyState>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Karyawan"
        description={
          limit === null
            ? `${active} kasir aktif`
            : `${active} dari ${limit} kasir aktif`
        }
        action={!isFull && <AddCashierButton />}
      />
      {isFull && (
        <p className="bg-card shadow-card mb-4 rounded-xl border p-4 text-sm">
          Batas kasir di paket Anda sudah tercapai. Nonaktifkan kasir lain atau
          pindah ke paket Pro untuk menambah.
        </p>
      )}
      <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
        {cashiers.map((c) => (
          <li key={String(c.id)}>
            <Link
              href={`/app/staff/${c.id}`}
              className="hover:bg-secondary focus-visible:ring-ring/50 flex items-center gap-3 p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">
                  {c.name}
                  {!c.isActive && (
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      (nonaktif)
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground block text-sm break-words tabular-nums">
                  {[c.phone && formatPhone(c.phone), visibleEmail(c.email)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span className="text-muted-foreground block text-sm tabular-nums">
                  {c.lastLoginAt
                    ? `Terakhir masuk ${formatDateTime(c.lastLoginAt)}`
                    : "Belum pernah masuk"}
                </span>
              </span>
              <ChevronRight
                className="text-muted-foreground size-4 shrink-0"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
