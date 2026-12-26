import type { Metadata } from "next";
import { OrdersManager } from "@/components/app/orders-manager";
import { parseOrderFilters } from "@/lib/order-list";
import { isReadOnlyStatus } from "@/lib/subscription";
import { listOrders } from "@/server/order-list";
import { getOrderDetail } from "@/server/order-detail";
import { currentSubscription } from "@/server/plan";
import { getWaDevice, sendsDoneMessage } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Order" };

export default async function OrdersPage({
  searchParams,
}: PageProps<"/app/orders">) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const params = await searchParams;
  const filters = parseOrderFilters(params);
  const [list, notifyDone, device, subscription, services, opened] =
    await Promise.all([
      listOrders(db, filters, Number(params.page), new Date()),
      sendsDoneMessage(db),
      getWaDevice(db),
      currentSubscription(db),
      db.service.count({ where: { isActive: true } }),
      params.order ? getOrderDetail(db, user, params.order) : null,
    ]);
  const canWrite = !isReadOnlyStatus(subscription?.status);
  return (
    <OrdersManager
      {...list}
      {...{ filters, notifyDone, canWrite, opened }}
      waDown={device?.status === "disconnected"}
      canCreate={canWrite && services > 0}
    />
  );
}
