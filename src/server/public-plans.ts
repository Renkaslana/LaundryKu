import { PLAN_FEATURES, type PlanFeature } from "@/lib/subscription";
import { planHasFeature } from "./plan";
import { prisma } from "./prisma";

/** Paket yang dijual, untuk halaman depan tanpa sesi. Harganya selalu sama dengan panel admin. */
export async function publicPlans() {
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { priceMonthly: "asc" },
    select: {
      code: true,
      name: true,
      priceMonthly: true,
      maxCashiers: true,
      features: true,
    },
  });
  return plans.map(({ features, priceMonthly, ...plan }) => ({
    ...plan,
    priceMonthly: priceMonthly.toNumber(),
    features: (Object.keys(PLAN_FEATURES) as PlanFeature[])
      .filter((key) => planHasFeature(features, key))
      .map((key) => PLAN_FEATURES[key]),
  }));
}
