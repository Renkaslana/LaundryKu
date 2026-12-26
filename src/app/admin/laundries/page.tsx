import type { Metadata } from "next";
import Link from "next/link";
import { LAUNDRY_COLUMNS } from "@/components/admin/laundry-columns";
import { LaundryFilters } from "@/components/admin/laundry-filters";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import {
  LAUNDRY_VIEWS,
  laundriesHref,
  parseLaundryFilters,
} from "@/lib/laundry-list";
import { listLaundries, requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Laundry" };

export default async function LaundriesPage({
  searchParams,
}: PageProps<"/admin/laundries">) {
  const { db } = await requireAdminPage();
  const params = await searchParams;
  const filters = parseLaundryFilters(params);
  const { rows, counts, total, page, pageCount } = await listLaundries(
    db,
    filters,
    Number(params.page),
  );
  return (
    <>
      <PageHeader title="Laundry" />
      <LaundryFilters filters={filters} counts={counts}>
        <DataList
          label="Daftar laundry"
          columns={LAUNDRY_COLUMNS}
          rows={rows}
          rowKey={(l) => String(l.id)}
          hrefFor={(l) => `/admin/laundries/${l.id}`}
          empty={
            filters.q ? (
              <EmptyState
                framed={false}
                title="Tidak ditemukan"
                action={
                  <Button asChild variant="outline">
                    <Link
                      href={laundriesHref(
                        counts[""] > 0 ? { q: filters.q } : {},
                      )}
                    >
                      {counts[""] > 0
                        ? `Lihat ${counts[""]} yang cocok di Semua`
                        : "Hapus pencarian"}
                    </Link>
                  </Button>
                }
              >
                Tidak ada laundry yang cocok di tab{" "}
                {LAUNDRY_VIEWS[filters.view]}.
              </EmptyState>
            ) : (
              <EmptyState
                framed={false}
                title={
                  filters.view === "attention"
                    ? "Semua laundry baik-baik saja"
                    : "Belum ada laundry di sini"
                }
              >
                {filters.view === "attention"
                  ? "Yang akan berakhir, menunggu bukti diperiksa, atau WhatsApp-nya terputus muncul di sini."
                  : "Laundry muncul di sini sesuai keadaannya."}
              </EmptyState>
            )
          }
        />
        <p className="text-muted-foreground mt-3 text-sm tabular-nums">
          {total} laundry
        </p>
        <Pagination
          page={page}
          pageCount={pageCount}
          hrefFor={(n) => laundriesHref(filters, n)}
        />
      </LaundryFilters>
    </>
  );
}
