"use client";

import { ChevronRight, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPhone } from "@/lib/phone";
import { CustomerDialog } from "./customer-form";
import { EmptyState, PageHeader } from "./page-header";

export type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  waOptOut: boolean;
};

export function CustomersManager({
  customers,
  query,
  page,
  pageCount,
  total,
}: {
  customers: CustomerRow[];
  query: string;
  page: number;
  pageCount: number;
  total: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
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
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(value.trim(), 1), 300);
  }

  const addButton = (
    <Button onClick={() => setAdding(true)}>
      <Plus aria-hidden />
      Tambah pelanggan
    </Button>
  );
  const isEmpty = total === 0 && !query;

  return (
    <>
      <PageHeader title="Pelanggan" action={!isEmpty && addButton} />
      {isEmpty ? (
        <EmptyState title="Belum ada pelanggan" action={addButton}>
          Simpan nama dan nomor WhatsApp pelanggan supaya order berikutnya lebih
          cepat dicatat.
        </EmptyState>
      ) : (
        <>
          <div className="relative mb-4">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              className="bg-card pl-10"
              placeholder="Cari nama atau nomor WhatsApp"
              aria-label="Cari pelanggan"
              defaultValue={query}
              onChange={(e) => search(e.target.value)}
            />
          </div>
          <div
            aria-busy={pending}
            className="transition-opacity aria-busy:opacity-60"
          >
            <p
              role="status"
              className="text-muted-foreground mb-2 text-sm tabular-nums"
            >
              {total} pelanggan
            </p>
            {customers.length === 0 ? (
              <EmptyState title="Tidak ditemukan">
                Tidak ada pelanggan yang cocok dengan “{query}”.
              </EmptyState>
            ) : (
              <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
                {customers.map((customer) => (
                  <li key={customer.id}>
                    <Link
                      href={`/app/customers/${customer.id}`}
                      className="hover:bg-secondary focus-visible:ring-ring/50 flex items-center gap-3 p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                    >
                      <Avatar name={customer.name} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium break-words">
                          {customer.name}
                        </span>
                        <span className="text-muted-foreground block text-sm tabular-nums">
                          {formatPhone(customer.phone)}
                          {customer.waOptOut && ", tidak dikirimi WA"}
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
            )}
            {pageCount > 1 && (
              <div className="mt-4 flex items-center justify-between gap-4">
                <Button
                  variant="outline"
                  disabled={page <= 1 || pending}
                  onClick={() => go(query, page - 1)}
                >
                  Sebelumnya
                </Button>
                <span className="text-muted-foreground text-sm tabular-nums">
                  Halaman {page} dari {pageCount}
                </span>
                <Button
                  variant="outline"
                  disabled={page >= pageCount || pending}
                  onClick={() => go(query, page + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            )}
          </div>
        </>
      )}
      <CustomerDialog
        open={adding}
        customer={null}
        onClose={() => setAdding(false)}
        onSaved={() => setAdding(false)}
      />
    </>
  );
}
