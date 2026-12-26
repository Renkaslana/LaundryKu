import type { Metadata } from "next";
import { CustomersManager } from "@/components/app/customers-manager";
import { isReadOnlyStatus } from "@/lib/subscription";
import { listCustomers } from "@/server/customers";
import { currentSubscription } from "@/server/plan";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Pelanggan" };

export default async function CustomersPage({
  searchParams,
}: PageProps<"/app/customers">) {
  const { db } = await requireTenantPage("owner", "cashier");
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const [list, subscription, services] = await Promise.all([
    listCustomers(db, query, Number(params.page)),
    currentSubscription(db),
    db.service.count({ where: { isActive: true } }),
  ]);
  const canWrite = !isReadOnlyStatus(subscription?.status);
  return (
    <CustomersManager
      {...list}
      {...{ query, canWrite }}
      canCreateOrder={canWrite && services > 0}
    />
  );
}
