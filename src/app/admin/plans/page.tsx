import type { Metadata } from "next";
import { PlanForm } from "@/components/admin/actions";
import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import type { PlanInput } from "@/lib/schemas";
import { PLAN_FEATURES, type PlanFeature } from "@/lib/subscription";
import { requireAdminPage } from "@/server/admin";
import { planHasFeature } from "@/server/plan";

export const metadata: Metadata = { title: "Paket" };

export default async function PlansPage() {
  const { db } = await requireAdminPage();
  const plans = await db.plan.findMany({ orderBy: { id: "asc" } });
  return (
    <>
      <PageHeader
        title="Paket"
        description="Harga baru berlaku untuk pembayaran berikutnya. Perubahan fitur dan batas kasir langsung berlaku."
      />
      <div className="grid items-start gap-6 md:grid-cols-2">
        {plans.map((plan) => (
          <Section key={plan.code} title={plan.name}>
            <PlanForm
              id={String(plan.id)}
              plan={{
                priceMonthly: plan.priceMonthly.toFixed(0),
                maxCashiers: String(plan.maxCashiers ?? ""),
                isActive: plan.isActive,
                features: Object.fromEntries(
                  Object.keys(PLAN_FEATURES).map((key) => [
                    key,
                    planHasFeature(plan.features, key as PlanFeature),
                  ]),
                ) as PlanInput["features"],
              }}
            />
          </Section>
        ))}
      </div>
    </>
  );
}
