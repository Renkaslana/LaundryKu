"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { formatDate, formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { CustomerDialog } from "./customer-form";
import { PageHeader } from "./page-header";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  waOptOut: boolean;
  lastOrderAt: Date | null;
  /** Sisa semua tagihannya, rupiah bulat. */
  owing: number;
};

const COLUMNS: Column<CustomerRow>[] = [
  {
    key: "avatar",
    header: "Inisial",
    card: "lead",
    className: "lg:hidden",
    cell: ({ name }) => <Avatar name={name} />,
  },
  {
    key: "nama",
    header: "Nama",
    card: "title",
    className: "lg:pl-5",
    cell: ({ name }) => <span className="break-words">{name}</span>,
  },
  {
    key: "nomor",
    header: "Nomor",
    card: "detail",
    cell: ({ phone, waOptOut }) => (
      <>
        <span className="whitespace-nowrap">{formatPhone(phone)}</span>
        {waOptOut && (
          <span className="text-muted-foreground block">Tidak dikirimi WA</span>
        )}
      </>
    ),
  },
  {
    key: "terakhir",
    header: "Order terakhir",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: ({ lastOrderAt }) =>
      lastOrderAt ? (
        <>
          <span className="lg:hidden">Terakhir </span>
          {formatDate(lastOrderAt)}
        </>
      ) : (
        <span className="text-muted-foreground">Belum pernah order</span>
      ),
  },
  {
    key: "piutang",
    header: "Belum lunas",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: ({ owing }) =>
      owing > 0 && (
        <span className="text-payment-partial block text-right font-semibold">
          {formatRupiah(owing)}
          <span className="block font-normal lg:hidden">belum lunas</span>
        </span>
      ),
  },
];

/** Muncul saat baris disorot; di layar sentuh selalu terlihat. */
const ORDER_COLUMN: Column<CustomerRow> = {
  key: "order",
  header: <span className="sr-only">Tindakan</span>,
  card: "none",
  align: "right",
  className: "w-40",
  cell: ({ id, name }) => (
    <Button
      asChild
      variant="outline"
      className="opacity-0 transition-opacity duration-100 focus-visible:opacity-100 pointer-coarse:opacity-100 [tr:hover_&]:opacity-100"
    >
      <Link
        href={`/app/orders/create?customer=${id}`}
        aria-label={`Order baru untuk ${name}`}
      >
        <Plus aria-hidden />
        Order baru
      </Link>
    </Button>
  ),
};

export function CustomersManager({
  rows,
  query: initialQuery,
  canWrite,
  canCreateOrder,
  page,
  pageCount,
  total,
}: {
  rows: CustomerRow[];
  query: string;
  canWrite: boolean;
  canCreateOrder: boolean;
  page: number;
  pageCount: number;
  total: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [query, setQuery] = useState(initialQuery);
  const [adding, setAdding] = useState(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  function go(q: string, nextPage: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (nextPage > 1) params.set("page", String(nextPage));
    startTransition(() => {
      router.replace(params.size ? `${pathname}?${params}` : pathname);
    });
  }

  function search(value: string) {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(value.trim(), 1), 300);
  }

  const addButton = canWrite && (
    <Button onClick={() => setAdding(true)}>
      <Plus aria-hidden />
      <span>
        Tambah<span className="max-sm:hidden"> pelanggan</span>
      </span>
    </Button>
  );
  const isEmpty = total === 0 && !initialQuery;

  return (
    <>
      <PageHeader title="Pelanggan" action={!isEmpty && addButton} />
      <div className="space-y-3 md:space-y-4">
        {isEmpty ? (
          <EmptyState title="Belum ada pelanggan" action={addButton}>
            Simpan nama dan nomor WhatsApp pelanggan supaya order berikutnya
            lebih cepat dicatat.
          </EmptyState>
        ) : (
          <>
            <SearchInput
              className="md:max-w-md"
              label="Cari nama atau nomor HP"
              value={query}
              onValueChange={search}
            />
            <div
              aria-busy={pending}
              className="transition-opacity aria-busy:opacity-60"
            >
              <DataList
                label="Daftar pelanggan"
                columns={canCreateOrder ? [...COLUMNS, ORDER_COLUMN] : COLUMNS}
                rows={rows}
                rowKey={(customer) => customer.id}
                hrefFor={(customer) => `/app/customers/${customer.id}`}
                empty={
                  <EmptyState
                    framed={false}
                    title="Tidak ditemukan"
                    action={
                      <Button variant="outline" onClick={() => search("")}>
                        Hapus pencarian
                      </Button>
                    }
                  >
                    Tidak ada pelanggan yang cocok dengan “{initialQuery}”.
                  </EmptyState>
                }
              />
              <p
                role="status"
                className="text-muted-foreground mt-3 text-sm tabular-nums"
              >
                {total} pelanggan
              </p>
              <Pagination
                page={page}
                pageCount={pageCount}
                onPage={(next) => {
                  go(initialQuery, next);
                  window.scrollTo({ top: 0 });
                }}
              />
            </div>
          </>
        )}
      </div>
      <CustomerDialog
        open={adding}
        customer={null}
        onClose={() => setAdding(false)}
        onSaved={() => setAdding(false)}
      />
    </>
  );
}
