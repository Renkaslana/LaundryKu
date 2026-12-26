import type { Prisma } from "@/generated/prisma/client";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import type { PlanInput } from "@/lib/schemas";
import {
  effectiveStatus,
  PLAN_FEATURES,
  type PlanFeature,
} from "@/lib/subscription";
import type { tenantDb } from "./db";

type Subscription = {
  status: SubscriptionStatus;
  plan: { features: Prisma.JsonValue; maxCashiers?: number | null };
};

/** Langganan laundry dengan status yang sudah dihitung menurut tanggal hari ini. */
export async function currentSubscription(
  db: ReturnType<typeof tenantDb>,
  now = new Date(),
) {
  const subscription = await db.subscription.findFirst({
    orderBy: { endsAt: "desc" },
    select: {
      id: true,
      status: true,
      endsAt: true,
      plan: {
        select: {
          id: true,
          name: true,
          priceMonthly: true,
          features: true,
          maxCashiers: true,
        },
      },
    },
  });
  return (
    subscription && {
      ...subscription,
      status: effectiveStatus(subscription, now),
    }
  );
}

export function planHasFeature(features: Prisma.JsonValue, name: PlanFeature) {
  return (
    typeof features === "object" &&
    features !== null &&
    !Array.isArray(features) &&
    features[name] === true
  );
}

/** Fitur paket (§10). `status` harus hasil effectiveStatus(). Masa coba mendapat semua fitur Pro. */
export function hasFeature(
  subscription: Subscription | null | undefined,
  feature: PlanFeature,
) {
  if (!subscription) return false;
  if (subscription.status === "trial") return true;
  if (!["active", "grace"].includes(subscription.status)) return false;
  return planHasFeature(subscription.plan.features, feature);
}

/** Isi paket dalam bentuk form admin. */
export function planInput(plan: {
  priceMonthly: Prisma.Decimal;
  maxCashiers: number | null;
  isActive: boolean;
  features: Prisma.JsonValue;
}): PlanInput {
  return {
    priceMonthly: plan.priceMonthly.toFixed(0),
    maxCashiers: String(plan.maxCashiers ?? ""),
    isActive: plan.isActive,
    features: Object.fromEntries(
      Object.keys(PLAN_FEATURES).map((key) => [
        key,
        planHasFeature(plan.features, key as PlanFeature),
      ]),
    ) as PlanInput["features"],
  };
}

/** Batas kasir aktif; null berarti tidak terbatas. */
export function cashierLimit(subscription: Subscription | null) {
  if (!subscription) return 0;
  if (subscription.status === "trial") return null;
  return subscription.plan.maxCashiers ?? null;
}
