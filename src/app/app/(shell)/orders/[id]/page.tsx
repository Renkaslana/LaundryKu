import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrderActions } from "@/components/app/order-actions";
import {
  OrderBody,
  OrderLinks,
  OrderSubtitle,
  OrderTitle,
} from "@/components/app/order-detail";
import { PageHeader } from "@/components/app/page-header";
import { getOrderDetail } from "@/server/order-detail";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Detail order" };

export default async function OrderPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]">) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const order = await getOrderDetail(db, user, (await params).id);
  if (!order) notFound();
  return (
    <>
      <PageHeader
        title={<OrderTitle order={order} />}
        description={<OrderSubtitle order={order} />}
        back={{ href: "/app/orders", label: "Order" }}
        action={<OrderLinks order={order} />}
      />
      <div className="max-lg:flex max-lg:grow max-lg:flex-col max-md:-mb-12 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="bg-card overflow-hidden rounded-xl border">
          <OrderBody order={order} />
        </div>
        {/* Di atas menu bawah pada HP, supaya tindakannya selalu terlihat. */}
        <OrderActions
          order={order}
          initialPay={(await searchParams).bayar === "1"}
          className="max-lg:bg-card lg:bg-card max-lg:sticky max-lg:bottom-0 max-lg:z-20 max-lg:mt-auto max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:-mx-4 max-md:border-t max-md:p-3 md:rounded-xl md:border md:p-4 lg:sticky lg:top-7"
        />
      </div>
    </>
  );
}
