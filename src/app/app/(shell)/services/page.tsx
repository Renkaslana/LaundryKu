import type { Metadata } from "next";
import { ServicesManager } from "@/components/app/services-manager";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { listServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Layanan & harga" };

export default async function ServicesPage() {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const [services, subscription] = await Promise.all([
    listServices(db),
    currentSubscription(db),
  ]);
  const isOwner = user.role === "owner";
  return (
    <ServicesManager
      services={services}
      canEdit={isOwner && !isReadOnlyStatus(subscription?.status)}
      note={isOwner ? undefined : "Hanya pemilik yang bisa mengubah layanan."}
    />
  );
}
