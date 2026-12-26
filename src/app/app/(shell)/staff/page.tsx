import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AddCashierButton } from "@/components/app/staff-forms";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateTime } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { isReadOnlyStatus } from "@/lib/subscription";
import { cashierLimit, currentSubscription } from "@/server/plan";
import { listCashiers, visibleEmail } from "@/server/staff";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Karyawan" };

type Row = Awaited<ReturnType<typeof listCashiers>>[number];

const COLUMNS: Column<Row>[] = [
  {
    key: "nama",
    header: "Nama",
    card: "title",
    cell: ({ name }) => <span className="break-words">{name}</span>,
  },
  {
    key: "kontak",
    header: "Kontak",
    card: "detail",
    cell: ({ phone, email }) => (
      <>
        {phone && (
          <span className="block whitespace-nowrap">{formatPhone(phone)}</span>
        )}
        {visibleEmail(email) && (
          <span className="block break-all">{visibleEmail(email)}</span>
        )}
      </>
    ),
  },
  {
    key: "masuk",
    header: "Terakhir masuk",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: ({ lastLoginAt }) =>
      lastLoginAt ? (
        <>
          <span className="lg:hidden">Masuk </span>
          {formatDateTime(lastLoginAt)}
        </>
      ) : (
        <span className="text-muted-foreground">Belum pernah masuk</span>
      ),
  },
  {
    key: "status",
    header: "Status",
    card: "side",
    cell: ({ isActive }) =>
      isActive ? (
        "Aktif"
      ) : (
        <span className="text-muted-foreground">Nonaktif</span>
      ),
  },
];

export default async function StaffPage() {
  const { db } = await requireTenantPage("owner");
  const [cashiers, subscription] = await Promise.all([
    listCashiers(db),
    currentSubscription(db),
  ]);
  const limit = cashierLimit(subscription);
  const active = cashiers.filter((c) => c.isActive).length;
  const isFull = limit !== null && active >= limit;
  const canWrite = !isReadOnlyStatus(subscription?.status);

  return (
    <>
      <PageHeader
        title="Karyawan"
        description={
          cashiers.length === 0
            ? undefined
            : limit === null
              ? `${active} kasir aktif`
              : `${active} dari ${limit} kasir aktif`
        }
        // Selalu dirender: dialognya masih menampilkan cara masuk setelah kasir terakhir dibuat.
        action={<AddCashierButton hidden={isFull || !canWrite} />}
      />
      <div className="space-y-3 md:space-y-4">
        {isFull && canWrite && (
          <Banner
            tone="info"
            title="Batas kasir tercapai."
            action={
              <Button asChild variant="outline">
                <Link href="/app/subscription">Lihat paket</Link>
              </Button>
            }
          >
            Nonaktifkan kasir lain, atau pindah ke paket Pro untuk menambah.
          </Banner>
        )}
        <DataList
          label="Daftar kasir"
          columns={COLUMNS}
          rows={cashiers}
          rowKey={(c) => String(c.id)}
          hrefFor={(c) => `/app/staff/${c.id}`}
          empty={
            <EmptyState framed={false} title="Belum ada kasir">
              Beri kasir akun sendiri supaya order dan pembayaran tercatat atas
              namanya. Kasir tidak bisa melihat laporan dan pengaturan.
            </EmptyState>
          }
        />
      </div>
    </>
  );
}
