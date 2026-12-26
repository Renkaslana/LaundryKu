import { Check } from "lucide-react";
import { formatRupiah } from "@/lib/format";
import { paidMonths } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import type { publicPlans } from "@/server/public-plans";
import { CtaLink, MaskedLines } from "./parts";

type Plan = Awaited<ReturnType<typeof publicPlans>>[number];

const AUDIENCE: Record<string, string> = {
  basic: "Cocok untuk usaha kecil",
  pro: "Untuk usaha yang berkembang",
};

function benefits(plan: Plan, previous: Plan | undefined) {
  return [
    ...(previous
      ? [`Semua fitur ${previous.name}`]
      : [
          "Order, pelanggan, dan nota tanpa batas",
          "WhatsApp otomatis ke pelanggan",
          "Total omzet, piutang, dan daftar transaksi",
        ]),
    plan.maxCashiers === null
      ? "Akun kasir tanpa batas"
      : `${plan.maxCashiers} akun kasir`,
    ...plan.features,
  ];
}

export function Pricing({ plans }: { plans: Plan[] }) {
  return (
    <section id="harga" data-pricing className="mkt-x mkt-y bg-[var(--mist)]">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <MaskedLines
          className="lg:col-span-8"
          lines={["Pilih Paket yang", "Sesuai dengan", "Kebutuhan Anda."]}
        />
        <p className="mkt-body max-w-[26rem] lg:col-span-4">
          Semua dimulai dengan 30 hari gratis, tanpa kartu. Bayar setahun cukup{" "}
          {paidMonths(12)} bulan.
        </p>
      </div>
      <div className="mt-14 grid gap-5 lg:mt-20 lg:grid-cols-[1fr_1.18fr] lg:items-center">
        {plans.map((plan, i) => (
          <PlanCard
            key={plan.code}
            name={plan.name}
            audience={AUDIENCE[plan.code]}
            price={plan.priceMonthly}
            benefits={benefits(plan, plans[i - 1])}
            featured={plan.code === "pro"}
          />
        ))}
      </div>
    </section>
  );
}

function PlanCard({
  name,
  audience,
  price,
  benefits,
  featured = false,
}: {
  name: string;
  audience?: string;
  price: number;
  benefits: string[];
  featured?: boolean;
}) {
  return (
    // Pembungkus luar digerakkan GSAP, kartunya sendiri oleh CSS saat disentuh.
    <div data-plan>
      <div
        className={cn(
          "mkt-plan flex flex-col items-start rounded-[1.75rem] p-7 lg:p-9",
          featured ? "bg-primary text-white lg:py-14" : "bg-white",
        )}
      >
        <h3 className="mkt-h3">Paket {name}</h3>
        {audience && <p className="mt-1">{audience}</p>}
        <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[clamp(2.5rem,3.3vw,3.75rem)] leading-none font-bold tracking-[-0.045em] tabular-nums">
            {formatRupiah(price)}
          </span>
          /bulan
        </p>
        <ul className="mt-7 mb-9 space-y-3">
          {benefits.map((benefit) => (
            <li key={benefit} className="flex gap-3">
              <Check
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  featured ? "text-white" : "text-primary",
                )}
                strokeWidth={3}
                aria-hidden
              />
              {benefit}
            </li>
          ))}
        </ul>
        <CtaLink
          href="/daftar"
          tone={featured ? "light" : "outline"}
          className="mt-auto w-full justify-center"
        >
          Mulai Sekarang
        </CtaLink>
      </div>
    </div>
  );
}
