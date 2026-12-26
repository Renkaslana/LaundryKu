import type { Metadata } from "next";
import Link from "next/link";
import { ReviewButtons } from "@/components/admin/actions";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";
import { PAYMENT_STATUS_LABELS } from "@/lib/subscription";
import { requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Bukti bayar" };

export default async function PaymentsPage() {
  const { db } = await requireAdminPage();
  const include = {
    plan: { select: { name: true } },
    laundry: { select: { name: true } },
    reviewedBy: { select: { name: true } },
  } as const;
  const [pending, reviewed] = await Promise.all([
    db.subscriptionPayment.findMany({
      where: { status: "pending" },
      orderBy: { id: "asc" }, // yang paling lama menunggu di atas
      include,
    }),
    db.subscriptionPayment.findMany({
      where: { status: { not: "pending" } },
      orderBy: { reviewedAt: "desc" },
      take: 30,
      include,
    }),
  ]);
  return (
    <>
      <PageHeader title="Bukti bayar" />
      {pending.length === 0 ? (
        <EmptyState title="Tidak ada yang menunggu">
          Bukti bayar baru dari pemilik laundry muncul di sini.
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {pending.map((p) => {
            const amount = formatRupiah(p.amount.toFixed(0));
            return (
              <li
                key={String(p.id)}
                className="bg-card shadow-card grid gap-4 rounded-xl border p-4 sm:grid-cols-[10rem_1fr] sm:p-6"
              >
                <a
                  href={`/api/proofs/${p.id}`}
                  target="_blank"
                  className="bg-secondary block h-48 overflow-hidden rounded-lg border"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- butuh sesi admin */}
                  <img
                    src={`/api/proofs/${p.id}`}
                    alt={`Bukti bayar ${p.laundry.name}, buka ukuran penuh`}
                    className="size-full object-contain"
                  />
                </a>
                <div className="min-w-0 space-y-3 tabular-nums">
                  <div>
                    <Link
                      href={`/admin/laundries/${p.laundryId}`}
                      className="font-semibold break-words underline-offset-4 hover:underline"
                    >
                      {p.laundry.name}
                    </Link>
                    <p className="text-2xl font-bold">{amount}</p>
                    <p className="text-muted-foreground text-sm">
                      {p.plan.name} {p.months} bulan, {METHOD_LABELS[p.method]},
                      dikirim {formatDateTime(p.createdAt)}
                    </p>
                  </div>
                  <ReviewButtons
                    id={String(p.id)}
                    summary={`${p.laundry.name}, ${p.plan.name} ${p.months} bulan, ${amount}`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {reviewed.length > 0 && (
        <section aria-labelledby="reviewed" className="mt-8">
          <h2 id="reviewed" className="mb-3 font-semibold">
            Sudah diperiksa
          </h2>
          <ul className="bg-card shadow-card divide-y rounded-xl border tabular-nums">
            {reviewed.map((p) => (
              <li
                key={String(p.id)}
                className="flex items-start justify-between gap-4 p-4"
              >
                <span className="min-w-0">
                  <Link
                    href={`/admin/laundries/${p.laundryId}`}
                    className="font-medium break-words underline-offset-4 hover:underline"
                  >
                    {p.laundry.name}
                  </Link>
                  <span className="text-muted-foreground block text-sm break-words">
                    {PAYMENT_STATUS_LABELS[p.status]} oleh{" "}
                    {p.reviewedBy?.name ?? "sistem"}
                    {p.reviewedAt && `, ${formatDateTime(p.reviewedAt)}`}
                    {p.note && `. ${p.note}`}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold">
                    {formatRupiah(p.amount.toFixed(0))}
                  </span>
                  {p.proofPath && (
                    <a
                      href={`/api/proofs/${p.id}`}
                      target="_blank"
                      className="text-primary text-sm font-medium"
                    >
                      Lihat bukti
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
