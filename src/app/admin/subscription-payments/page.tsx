import type { Metadata } from "next";
import Link from "next/link";
import { ReviewButtons } from "@/components/admin/actions";
import { StateChange } from "@/components/admin/state-change";
import { PageHeader } from "@/components/app/page-header";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { TabNav } from "@/components/ui/tab-nav";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";
import { SUBSCRIPTION_LABELS } from "@/lib/subscription";
import {
  pendingPayments,
  requireAdminPage,
  reviewedPayments,
} from "@/server/admin";
import { billingInfo } from "@/server/billing";

export const metadata: Metadata = { title: "Bukti bayar" };

const PATH = "/admin/subscription-payments";
const TABS = { "": "Menunggu", approved: "Diterima", rejected: "Ditolak" };

export default async function PaymentsPage({
  searchParams,
}: PageProps<"/admin/subscription-payments">) {
  const { db } = await requireAdminPage();
  const params = await searchParams;
  const status =
    params.status === "approved" || params.status === "rejected"
      ? params.status
      : "";
  const waiting = await db.subscriptionPayment.count({
    where: { status: "pending" },
  });
  return (
    <>
      <PageHeader title="Bukti bayar" />
      <div className="space-y-4">
        <TabNav
          replace
          label="Hasil pemeriksaan"
          className="max-md:-mx-4 max-md:px-4"
          items={Object.entries(TABS).map(([value, label]) => ({
            href: value ? `${PATH}?status=${value}` : PATH,
            label,
            count: value === "" ? waiting : undefined,
            active: value === status,
          }))}
        />
        {status === "" ? (
          <Pending rows={await pendingPayments(db)} />
        ) : (
          <Reviewed
            status={status}
            result={await reviewedPayments(db, status, Number(params.page))}
          />
        )}
      </div>
    </>
  );
}

function Pending({
  rows,
}: {
  rows: Awaited<ReturnType<typeof pendingPayments>>;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState title="Tidak ada yang menunggu">
        Bukti bayar baru dari pemilik laundry muncul di sini.
      </EmptyState>
    );
  }
  const { bankName, accountName } = billingInfo();
  return (
    <ul className="space-y-4">
      {rows.map((p) => {
        const amount = formatRupiah(p.amount.toFixed(0));
        const proof = `/api/proofs/${p.id}`;
        const { current } = p;
        return (
          <li
            key={String(p.id)}
            className="bg-card shadow-card grid gap-4 rounded-xl border p-4 sm:grid-cols-[12rem_1fr] sm:gap-6 sm:p-6"
          >
            <a
              href={proof}
              target="_blank"
              className="bg-secondary focus-visible:ring-ring/50 block h-56 overflow-hidden rounded-lg border outline-none focus-visible:ring-[3px]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- butuh sesi admin */}
              <img
                src={proof}
                alt={`Bukti bayar ${p.laundry.name}, buka ukuran penuh`}
                className="size-full object-contain"
              />
            </a>
            <div className="min-w-0 space-y-3 tabular-nums">
              <div>
                <Link
                  href={`/admin/laundries/${p.laundryId}`}
                  className="focus-visible:ring-ring/50 -my-2.5 inline-block rounded-sm py-2.5 font-semibold break-words underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
                >
                  {p.laundry.name}
                </Link>
                {p.laundry.status === "suspended" && (
                  <span className="text-destructive text-sm font-semibold">
                    {" "}
                    (sedang nonaktif)
                  </span>
                )}
                <p className="text-2xl font-bold">{amount}</p>
                <p className="text-muted-foreground text-sm">
                  {METHOD_LABELS[p.method]}, dikirim{" "}
                  {formatDateTime(p.createdAt)}
                </p>
              </div>
              <StateChange
                from={{
                  label:
                    current.status === "active"
                      ? current.plan.name
                      : SUBSCRIPTION_LABELS[current.status],
                  date: formatDate(current.endsAt),
                }}
                to={{
                  label: `${p.plan.name} ${p.months} bulan`,
                  date: formatDate(p.endsAt),
                }}
              />
              <ReviewButtons
                id={String(p.id)}
                laundry={p.laundry.name}
                amount={amount}
                proof={proof}
                account={[bankName, accountName]
                  .filter(Boolean)
                  .join(" atas nama ")}
                from={{
                  label:
                    current.status === "active"
                      ? current.plan.name
                      : SUBSCRIPTION_LABELS[current.status],
                  date: formatDate(current.endsAt),
                }}
                to={{
                  label: `${p.plan.name} ${p.months} bulan`,
                  date: formatDate(p.endsAt),
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type Row = Awaited<ReturnType<typeof reviewedPayments>>["rows"][number];

const COLUMNS: Column<Row>[] = [
  {
    key: "laundry",
    header: "Laundry",
    card: "title",
    cell: (p) => p.laundry.name,
  },
  {
    key: "paket",
    header: "Paket",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: (p) => `${p.plan.name} ${p.months} bulan, ${METHOD_LABELS[p.method]}`,
  },
  {
    key: "diperiksa",
    header: "Diperiksa",
    card: "detail",
    cell: (p) =>
      `${p.reviewedAt ? formatDateTime(p.reviewedAt) : "Tanggal tidak ada"} oleh ${p.reviewedBy?.name ?? "sistem"}`,
  },
  {
    key: "jumlah",
    header: "Jumlah",
    card: "side",
    align: "right",
    cell: (p) => (
      <span className="font-semibold">{formatRupiah(p.amount.toFixed(0))}</span>
    ),
  },
  {
    key: "bukti",
    header: <span className="sr-only">Bukti</span>,
    card: "side",
    align: "right",
    cell: (p) =>
      p.proofPath && (
        <a
          href={`/api/proofs/${p.id}`}
          target="_blank"
          aria-label={`Lihat bukti ${p.laundry.name}`}
          className="text-primary-strong focus-visible:ring-ring/50 inline-flex min-h-11 items-center rounded-sm font-semibold whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
        >
          Lihat bukti
        </a>
      ),
  },
];
const REASON: Column<Row> = {
  key: "alasan",
  header: "Alasan",
  card: "detail",
  cell: (p) => p.note && <span className="break-words">{p.note}</span>,
};

function Reviewed({
  status,
  result: { rows, page, pageCount },
}: {
  status: "approved" | "rejected";
  result: Awaited<ReturnType<typeof reviewedPayments>>;
}) {
  return (
    <div>
      <DataList
        label={`Bukti bayar ${TABS[status].toLowerCase()}`}
        columns={
          status === "rejected"
            ? [...COLUMNS.slice(0, 3), REASON, ...COLUMNS.slice(3)]
            : COLUMNS
        }
        rows={rows}
        rowKey={(p) => String(p.id)}
        hrefFor={(p) => `/admin/laundries/${p.laundryId}`}
        empty={
          <EmptyState framed={false} title="Belum ada">
            Bukti yang {TABS[status].toLowerCase()} tersimpan di sini.
          </EmptyState>
        }
      />
      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(n) => `${PATH}?status=${status}&page=${n}`}
      />
    </div>
  );
}
