import type { Metadata } from "next";
import { ServicesManager } from "@/components/app/services-manager";
import { listServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Layanan & harga" };

export default async function ServicesPage() {
  const { db, user } = await requireTenantPage("owner", "cashier");
  return (
    <ServicesManager
      services={await listServices(db)}
      canEdit={user.role === "owner"}
    />
  );
}
