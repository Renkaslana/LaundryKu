"use client";

import { SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PaymentText } from "@/components/app/payment-text";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { type Column, DataList } from "@/components/ui/data-list";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchInput } from "@/components/ui/search-input";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import type { OrderDetail } from "@/types";

const line = (item: OrderDetail["items"][number]) =>
  `${formatQty(String(item.qty))} ${UNIT_LABELS[item.unit]} ${item.serviceName}`;

const summary = (order: OrderDetail) => order.items.map(line).join(", ");

/** Daftar order seperti di REDESIGN_PROPOSAL §2a, dengan data mock. */
export function OrderListDemo({
  orders,
  opened,
  now,
  baseHref,
}: {
  orders: OrderDetail[];
  /** Order yang drawer-nya terbuka, dari alamat halaman. */
  opened: OrderDetail | null;
  now: Date;
  /** Alamat daftar tanpa order terbuka, misalnya "?tahap=done". */
  baseHref: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [checked, setChecked] = useState<string[]>([]);
  const words = query.trim().toLowerCase();
  const rows = orders.filter((order) =>
    [order.code, order.customer.name].some((text) =>
      text.toLowerCase().includes(words),
    ),
  );

  const columns: Column<OrderDetail>[] = [
    {
      key: "pilih",
      header: "Pilih",
      card: "lead",
      className: "w-14",
      cell: (order) => (
        <label className="-m-3 flex size-11 cursor-pointer items-center justify-center">
          <Checkbox
            aria-label={`Pilih ${order.code}`}
            checked={checked.includes(order.id)}
            onCheckedChange={(on) =>
              setChecked((ids) =>
                on ? [...ids, order.id] : ids.filter((id) => id !== order.id),
              )
            }
          />
        </label>
      ),
    },
    {
      key: "pelanggan",
      header: "Pelanggan",
      card: "title",
      cell: (order) => order.customer.name,
    },
    {
      key: "nota",
      header: "Nota",
      card: "detail",
      className: "whitespace-nowrap",
      cell: (order) => order.code,
    },
    {
      key: "cucian",
      header: "Cucian",
      card: "detail",
      cell: summary,
    },
    {
      key: "estimasi",
      header: "Estimasi",
      card: "detail",
      className: "whitespace-nowrap",
      cell: (order) => {
        const late =
          order.estimatedDoneAt < now &&
          ["received", "washing", "ironing"].includes(order.status);
        return (
          <span className={late ? "text-destructive font-semibold" : ""}>
            {late && "Lewat "}
            {formatDateTime(order.estimatedDoneAt)}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      card: "side",
      cell: (order) => <StatusBadge status={order.status} />,
    },
    {
      key: "total",
      header: "Total",
      card: "side",
      align: "right",
      className: "whitespace-nowrap",
      cell: (order) => (
        <span className="font-semibold">{formatRupiah(order.total)}</span>
      ),
    },
    {
      key: "bayar",
      header: "Bayar",
      card: "side",
      className: "whitespace-nowrap",
      cell: (order) => (
        <PaymentText
          status={order.paymentStatus}
          remaining={order.total - order.paidAmount}
        />
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <SearchInput
          label="Cari kode nota atau nama"
          value={query}
          onValueChange={setQuery}
        />
        <Button variant="outline">
          <SlidersHorizontal aria-hidden />
          Filter
        </Button>
      </div>
      <DataList
        label="Contoh daftar order"
        columns={columns}
        rows={rows}
        rowKey={(order) => order.id}
        hrefFor={(order) => `${baseHref}&order=${order.id}#daftar`}
        isSelected={(order) =>
          order.id === opened?.id || checked.includes(order.id)
        }
        empty={
          <EmptyState framed={false} title="Tidak ada order yang cocok">
            Coba kata lain, atau hapus pencarian.
          </EmptyState>
        }
      />
      <Dialog
        open={opened !== null}
        onOpenChange={(open) =>
          !open && router.push(`${baseHref}#daftar`, { scroll: false })
        }
      >
        {opened && (
          <DialogContent variant="drawer">
            <DialogHeader>
              <DialogTitle>{opened.customer.name}</DialogTitle>
              <DialogDescription>{opened.code}</DialogDescription>
            </DialogHeader>
            <DialogBody className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <StatusBadge status={opened.status} />
                <span className="text-muted-foreground text-sm">
                  Estimasi {formatDateTime(opened.estimatedDoneAt)}
                </span>
              </div>
              <dl className="divide-y tabular-nums">
                {opened.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-4 py-3"
                  >
                    <dt>{line(item)}</dt>
                    <dd className="font-semibold">
                      {formatRupiah(item.subtotal)}
                    </dd>
                  </div>
                ))}
                <div className="flex justify-between gap-4 py-3 text-lg font-bold">
                  <dt>Total</dt>
                  <dd>{formatRupiah(opened.total)}</dd>
                </div>
              </dl>
            </DialogBody>
            <DialogFooter>
              <Button size="lg" className="w-full">
                Tindakan utama
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
