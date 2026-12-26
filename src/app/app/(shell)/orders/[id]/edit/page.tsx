import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { OrderForm } from "@/components/app/order-form";
import { PageHeader } from "@/components/app/page-header";
import { toHundredths } from "@/lib/order-calc";
import { EDITABLE_STATUSES } from "@/lib/order-status";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { listOrderServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Ubah order" };

export default async function EditOrderPage({
  params,
}: PageProps<"/app/orders/[id]/edit">) {
  const { db, laundryId } = await requireTenantPage("owner", "cashier");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const order = await db.order.findUnique({
    where: { id: id.data, deletedAt: null },
    include: { items: true, customer: true },
  });
  if (!order) notFound();
  if (
    !EDITABLE_STATUSES.includes(order.status) ||
    isReadOnlyStatus((await currentSubscription(db))?.status)
  ) {
    redirect(`/app/orders/${order.id}`);
  }
  const [services, laundry] = await Promise.all([
    listOrderServices(db, order.items),
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
  ]);
  return (
    <>
      <PageHeader
        title={`Ubah ${order.code}`}
        back={{ href: `/app/orders/${order.id}`, label: order.code }}
      />
      <OrderForm
        orderId={String(order.id)}
        services={services}
        startAt={order.createdAt.getTime()}
        weightRounding={toHundredths(laundry.weightRounding.toString())}
        initial={{
          customer: {
            id: String(order.customer.id),
            name: order.customer.name,
            phone: formatPhone(order.customer.phone),
          },
          quantities: Object.fromEntries(
            order.items.map((i) => [
              String(i.serviceId),
              i.qty.toString().replace(".", ","),
            ]),
          ),
          discountType: "amount",
          discountValue: order.discount.isZero()
            ? ""
            : order.discount.toFixed(0),
          notes: order.notes ?? "",
        }}
      />
    </>
  );
}
