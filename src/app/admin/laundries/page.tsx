import Form from "next/form";
import type { Metadata } from "next";
import { LaundryRow } from "@/components/admin/laundry-row";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Pagination } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { SUBSCRIPTION_LABELS } from "@/lib/subscription";
import {
  type LaundryFilter,
  listLaundries,
  ordersThisMonth,
  requireAdminPage,
} from "@/server/admin";

export const metadata: Metadata = { title: "Laundry" };

const PAGE_SIZE = 20;
const FILTERS: Record<string, string> = {
  ...SUBSCRIPTION_LABELS,
  suspended: "Dinonaktifkan",
};

export default async function LaundriesPage({
  searchParams,
}: PageProps<"/admin/laundries">) {
  const { db } = await requireAdminPage();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status = (
    typeof params.status === "string" && Object.hasOwn(FILTERS, params.status)
      ? params.status
      : ""
  ) as LaundryFilter;
  const all = await listLaundries(db, { q, status });
  const pageCount = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number(params.page)) || 1),
  );
  const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const orders = await ordersThisMonth(
    db,
    rows.map((l) => l.id),
  );
  return (
    <>
      <PageHeader title="Laundry" />
      <Form
        action="/admin/laundries"
        className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem_auto]"
      >
        <Input
          key={q}
          type="search"
          name="q"
          defaultValue={q}
          className="bg-card"
          placeholder="Cari nama, pemilik, email, atau nomor"
          aria-label="Cari laundry"
        />
        <NativeSelect
          key={`s-${status}`}
          name="status"
          defaultValue={status}
          className="bg-card"
          aria-label="Status langganan"
        >
          <NativeSelectOption value="">Semua status</NativeSelectOption>
          {Object.entries(FILTERS).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button type="submit" variant="outline">
          Cari
        </Button>
      </Form>
      <p className="text-muted-foreground mb-2 text-sm tabular-nums">
        {all.length} laundry
      </p>
      {rows.length === 0 ? (
        <EmptyState title="Tidak ditemukan">
          Tidak ada laundry yang cocok dengan pencarian ini.
        </EmptyState>
      ) : (
        <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
          {rows.map((laundry) => (
            <LaundryRow
              key={String(laundry.id)}
              laundry={laundry}
              note={`${orders.get(laundry.id) ?? 0} order bulan ini`}
            />
          ))}
        </ul>
      )}
      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(n) =>
          `/admin/laundries?${new URLSearchParams({ q, status, page: String(n) })}`
        }
      />
    </>
  );
}
