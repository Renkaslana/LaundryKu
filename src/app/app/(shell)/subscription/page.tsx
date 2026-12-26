import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { RenewalForm } from "@/components/app/renewal-form";
import { Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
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
          <dl className="bg-card shadow-card grid grid-cols-2 gap-4 rounded-xl border p-4 tabular-nums sm:grid-cols-3 sm:p-6">
            <Fact label="Paket">
              {status === "trial"
                ? "Masa coba (fitur Pro)"
                : subscription.plan.name}
            </Fact>
            <Fact label="Status">{SUBSCRIPTION_LABELS[status]}</Fact>
            <Fact
              label={
                status === "trial" || status === "active"
                  ? "Berlaku sampai"
                  : "Berakhir"
              }
            >
              {formatDate(subscription.endsAt)}
            </Fact>
          </dl>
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
          <Section
            title="Perpanjang"
            description={`Sisa hari tidak hangus. Jika pindah paket, sisanya dihitung ulang menurut harga. Setelah berakhir, ada tenggang ${GRACE_DAYS} hari.`}
          >
            <RenewalForm
              currentPlanId={String(subscription?.plan.id ?? "")}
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
          </Section>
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
            <h2 id="history" className="mb-3 font-semibold">
              Riwayat pembayaran
            </h2>
            <ul className="bg-card shadow-card divide-y rounded-xl border tabular-nums">
              {payments.map((p) => (
                <li
                  key={String(p.id)}
                  className="flex items-start justify-between gap-4 p-4"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {p.plan.name} {p.months} bulan
                    </span>
                    <span className="text-muted-foreground block text-sm break-words">
                      {formatDate(p.createdAt)},{" "}
                      {PAYMENT_STATUS_LABELS[p.status].toLowerCase()}
                      {p.status === "rejected" && p.note && `: ${p.note}`}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold">
                    {formatRupiah(p.amount.toFixed(0))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {support && (
          <p className="text-muted-foreground text-sm">
            Ada kendala?{" "}
            <a
              href={support}
              target="_blank"
              rel="noreferrer"
              className="text-primary font-medium underline"
            >
              Chat admin LaundryKu
            </a>
          </p>
        )}
      </div>
    </>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-lg font-semibold">{children}</dd>
    </div>
  );
}
