import { MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { ExportMenu } from "@/components/app/export-menu";
import { PageHeader } from "@/components/app/page-header";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { StatStrip } from "@/components/ui/stat-strip";
import { formatDate, formatRupiah } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/order-status";
import { chatUrl } from "@/lib/whatsapp";
import { currentSubscription, hasFeature } from "@/server/plan";
import { receivableSummary } from "@/server/queries";
import { listReceivables } from "@/server/reports";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Piutang" };

const PAGE_SIZE = 20;

type Row = Awaited<ReturnType<typeof listReceivables>>[number];

const chatButton = (row: Row, laundry: string, className?: string) => (
  <Button asChild variant="outline" className={className}>
    <a
      href={chatUrl(
        row.waNumber,
        `Halo ${row.customer}, sisa tagihan cucian dengan nota ${row.code} di ${laundry} sebesar ${formatRupiah(row.remaining)}. Terima kasih.`,
      )}
      target="_blank"
      rel="noreferrer"
      aria-label={`Tagih ${row.customer} lewat WhatsApp`}
    >
      <MessageCircle aria-hidden />
      Tagih
    </a>
  </Button>
);

const columns = (laundry: string): Column<Row>[] => [
  {
    key: "pelanggan",
    header: "Pelanggan",
    card: "title",
    cell: (row) => (
      <>
        <span className="block break-words">{row.customer}</span>
        <span className="text-muted-foreground block text-sm font-normal whitespace-nowrap">
          {row.code}
        </span>
      </>
    ),
  },
  {
    key: "nomor",
    header: "Nomor",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (row) => row.phone,
  },
  {
    key: "masuk",
    header: "Masuk",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (row) => (
      <>
        <span className="lg:hidden">{STATUS_LABELS[row.status]}, masuk </span>
        {formatDate(row.createdAt)}
      </>
    ),
  },
  {
    key: "status",
    header: "Status",
    card: "none",
    cell: (row) => <StatusBadge status={row.status} />,
  },
  {
    key: "sisa",
    header: "Sisa tagihan",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: (row) => (
      <span className="flex flex-col items-end">
        <span className="font-semibold">{formatRupiah(row.remaining)}</span>
        <span className="text-payment-partial text-sm font-semibold">
          {row.paid > 0 ? `DP ${formatRupiah(row.paid)}` : "Belum bayar"}
        </span>
      </span>
    ),
  },
  {
    key: "tagih",
    header: <span className="sr-only">Tagih</span>,
    card: "none",
    align: "right",
    className: "w-36",
    cell: (row) => chatButton(row, laundry),
  },
  {
    key: "tagih-hp",
    header: "",
    card: "side",
    className: "lg:hidden",
    cell: (row) => chatButton(row, laundry, "mt-1"),
  },
];

export default async function ReceivablesPage({
  searchParams,
}: PageProps<"/app/payments/receivables">) {
  const { db, user, laundryId } = await requireTenantPage("owner", "cashier");
  const canExport =
    user.role === "owner" &&
    hasFeature(await currentSubscription(db), "export");
  const [{ count, amount }, laundry] = await Promise.all([
    receivableSummary(db),
    db.laundry.findUniqueOrThrow({
      where: { id: laundryId },
      select: { name: true },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const page = Math.min(
    pageCount,
    Math.max(1, Math.trunc(Number((await searchParams).page)) || 1),
  );
  const rows = await listReceivables(db, {
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <>
      <PageHeader
        title="Piutang"
        action={
          canExport &&
          count > 0 && <ExportMenu query={{ type: "receivables" }} />
        }
      />
      <div className="space-y-3 md:space-y-4">
        {count > 0 && (
          <StatStrip
            label="Ringkasan piutang"
            items={[
              { label: "Belum dibayar", value: formatRupiah(amount) },
              { label: "Jumlah order", value: count },
            ]}
          />
        )}
        <DataList
          label="Order belum lunas, yang paling lama di atas"
          columns={columns(laundry.name)}
          rows={rows}
          rowKey={(row) => row.id}
          hrefFor={(row) => `/app/orders/${row.id}`}
          empty={
            <EmptyState framed={false} title="Tidak ada piutang">
              Semua order sudah lunas.
            </EmptyState>
          }
        />
        <Pagination
          page={page}
          pageCount={pageCount}
          hrefFor={(n) => `/app/payments/receivables?page=${n}`}
        />
      </div>
    </>
  );
}
