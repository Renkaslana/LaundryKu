import type { Metadata } from "next";
import Link from "next/link";
import { OrderForm } from "@/components/app/order-form";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { toHundredths } from "@/lib/order-calc";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { listOrderServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Order baru" };

export default async function CreateOrderPage({
  searchParams,
}: PageProps<"/app/orders/create">) {
  const { db, laundryId, user } = await requireTenantPage("owner", "cashier");
  if (isReadOnlyStatus((await currentSubscription(db))?.status)) {
    return (
      <>
        <PageHeader
          title="Order baru"
          back={{ href: "/app/orders", label: "Order" }}
        />
        <EmptyState title="Order baru belum bisa dicatat">
          Langganan laundry ini sudah habis.{" "}
          {user.role === "owner"
            ? "Order lama dan laporan tetap bisa dilihat."
            : "Order lama tetap bisa dilihat. Beri tahu pemilik untuk memperpanjang."}
        </EmptyState>
      </>
    );
  }
  const customerId = idSchema.safeParse((await searchParams).customer);
  const [services, laundry, customer] = await Promise.all([
    listOrderServices(db),
    db.laundry.findUniqueOrThrow({ where: { id: laundryId } }),
    customerId.success
      ? db.customer.findUnique({ where: { id: customerId.data } })
      : null,
  ]);
  if (services.length === 0) {
    const isOwner = user.role === "owner";
    return (
      <>
        <PageHeader
          title="Order baru"
          back={{ href: "/app/orders", label: "Order" }}
        />
        <EmptyState
          title="Belum ada layanan aktif"
          action={
            isOwner && (
              <Button asChild>
                <Link href="/app/services">Atur layanan</Link>
              </Button>
            )
          }
        >
          {isOwner
            ? "Tambahkan layanan dan harganya dulu sebelum mencatat order."
            : "Minta pemilik menambahkan layanan dan harganya dulu."}
        </EmptyState>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Order baru"
        back={{ href: "/app/orders", label: "Order" }}
      />
      <OrderForm
        services={services}
        startAt={new Date().getTime()}
        weightRounding={toHundredths(laundry.weightRounding.toString())}
        initial={{
          customer: customer && {
            id: String(customer.id),
            name: customer.name,
            phone: formatPhone(customer.phone),
          },
          quantities: {},
          discountType: "amount",
          discountValue: "",
          notes: "",
        }}
      />
    </>
  );
}
