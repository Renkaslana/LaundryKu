import type { Metadata } from "next";
import type { SubscriptionPaymentStatus } from "@/generated/prisma/enums";
import { PageHeader } from "@/components/app/page-header";
import { RenewalForm } from "@/components/app/renewal-form";
import { Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { type Column, DataList } from "@/components/ui/data-list";
import { StatStrip } from "@/components/ui/stat-strip";
import { formatDate, formatRupiah } from "@/lib/format";
import {
  GRACE_DAYS,
  PAYMENT_STATUS_LABELS,
  PLAN_FEATURES,
  type PlanFeature,
  SUBSCRIPTION_LABELS,
} from "@/lib/subscription";
import { billingInfo, supportUrl } from "@/server/billing";
import { currentSubscription, planHasFeature } from "@/server/plan";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Langganan" };

type Row = {
  id: string;
  date: string;
  plan: string;
  amount: string;
  status: SubscriptionPaymentStatus;
  note: string | null;
};

const COLUMNS: Column<Row>[] = [
  { key: "tanggal", header: "Dikirim", card: "detail", cell: (p) => p.date },
  { key: "paket", header: "Paket", card: "title", cell: (p) => p.plan },
  {
    key: "status",
    header: "Status",
    card: "detail",
    cell: (p) => (
      <span
        className={
          p.status === "rejected" ? "text-destructive break-words" : undefined
        }
      >
        {PAYMENT_STATUS_LABELS[p.status]}
        {p.status === "rejected" && p.note && `: ${p.note}`}
      </span>
    ),
  },
  {
    key: "jumlah",
    header: "Jumlah",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: (p) => <span className="font-semibold">{p.amount}</span>,
  },
];

export default async function SubscriptionPage() {
  const { db } = await requireTenantPage("owner");
  const [subscription, plans, payments] = await Promise.all([
    currentSubscription(db),
    db.plan.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: "asc" },
    }),
    db.subscriptionPayment.findMany({
      orderBy: { id: "desc" },
      take: 12,
      include: { plan: { select: { name: true } } },
    }),
  ]);
  const billing = billingInfo();
  const support = supportUrl();
  const pending = payments.find((p) => p.status === "pending");
  const canPay = Boolean(billing.accountNumber || billing.qrisUrl);
  const status = subscription?.status;

  return (
    <>
      <PageHeader title="Langganan" />
      <div className="space-y-6">
        {subscription && status && (
          <StatStrip
            label="Langganan sekarang"
            items={[
              {
                label: "Paket",
                value: status === "trial" ? "Pro" : subscription.plan.name,
                note:
                  status === "trial"
                    ? "Semua fitur selama masa coba"
                    : undefined,
              },
              { label: "Status", value: SUBSCRIPTION_LABELS[status] },
              {
                label:
                  status === "trial" || status === "active"
                    ? "Berlaku sampai"
                    : "Berakhir",
                value: formatDate(subscription.endsAt),
              },
            ]}
          />
        )}

        {pending ? (
          <Section
            title="Bukti bayar sedang diperiksa"
            description={`Paket ${pending.plan.name} ${pending.months} bulan, ${formatRupiah(pending.amount.toFixed(0))}, dikirim ${formatDate(pending.createdAt)}. Hasilnya kami kirim lewat email.`}
          >
            <Button asChild variant="outline">
              <a href={`/api/proofs/${pending.id}`} target="_blank">
                Lihat bukti
              </a>
            </Button>
          </Section>
        ) : canPay && plans.length > 0 ? (
          <section aria-labelledby="perpanjang" className="space-y-3">
            <div>
              <h2 id="perpanjang" className="font-bold">
                Perpanjang
              </h2>
              <p className="text-muted-foreground text-sm">
                {`Sisa hari tidak hangus. Jika pindah paket, sisanya dihitung ulang menurut harga. Setelah berakhir, ada tenggang ${GRACE_DAYS} hari.`}
              </p>
            </div>
            <RenewalForm
              now={new Date()}
              current={
                subscription && {
                  planId: String(subscription.plan.id),
                  status: subscription.status,
                  endsAt: subscription.endsAt,
                  price: Number(subscription.plan.priceMonthly),
                }
              }
              billing={billing}
              plans={plans.map((plan) => ({
                id: String(plan.id),
                name: plan.name,
                price: Number(plan.priceMonthly),
                points: [
                  plan.maxCashiers === null
                    ? "Akun kasir tanpa batas"
                    : `${plan.maxCashiers} akun kasir`,
                  "Notifikasi WhatsApp ke pelanggan",
                  ...Object.entries(PLAN_FEATURES)
                    .filter(([key]) =>
                      planHasFeature(plan.features, key as PlanFeature),
                    )
                    .map(([, label]) => label),
                ],
              }))}
            />
          </section>
        ) : (
          <Section
            title="Perpanjang"
            description="Pembayaran lewat aplikasi belum tersedia. Hubungi admin LaundryKu untuk memperpanjang."
          >
            {null}
          </Section>
        )}

        {payments.length > 0 && (
          <section aria-labelledby="history">
            <h2 id="history" className="mb-3 font-bold">
              Riwayat pembayaran
            </h2>
            <DataList
              label="Riwayat pembayaran"
              columns={COLUMNS}
              rows={payments.map((p) => ({
                id: String(p.id),
                date: formatDate(p.createdAt),
                plan: `${p.plan.name} ${p.months} bulan`,
                amount: formatRupiah(p.amount.toFixed(0)),
                status: p.status,
                note: p.note,
              }))}
              rowKey={(p) => p.id}
              empty={null}
            />
          </section>
        )}
        {support && (
          <p className="text-muted-foreground text-sm">
            Ada kendala?{" "}
            <a
              href={support}
              target="_blank"
              rel="noreferrer"
              className="text-primary-strong inline-block py-3 font-semibold underline underline-offset-4"
            >
              Chat admin LaundryKu
            </a>
          </p>
        )}
      </div>
    </>
  );
}
