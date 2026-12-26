import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { CashierActions } from "@/components/app/staff-forms";
import { type Column, DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { StatStrip } from "@/components/ui/stat-strip";
import { formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { cashierActivity, getCashier, visibleEmail } from "@/server/staff";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Karyawan" };

type Activity = Awaited<ReturnType<typeof cashierActivity>>["history"][number];

const COLUMNS: Column<Activity>[] = [
  {
    key: "aktivitas",
    header: "Aktivitas",
    card: "title",
    cell: ({ text }) => <span className="break-words">{text}</span>,
  },
  {
    key: "waktu",
    header: "Waktu",
    card: "detail",
    className: "lg:whitespace-nowrap",
    cell: ({ time }) => time,
  },
  {
    key: "jumlah",
    header: "Jumlah",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: ({ amount }) => <span className="font-semibold">{amount}</span>,
  },
];

export default async function CashierPage({
  params,
}: PageProps<"/app/staff/[id]">) {
  const { db } = await requireTenantPage("owner");
  const id = idSchema.safeParse((await params).id);
  const cashier = id.success ? await getCashier(db, id.data) : null;
  if (!cashier) notFound();
  const [activity, subscription] = await Promise.all([
    cashierActivity(db, cashier.id),
    currentSubscription(db),
  ]);
  const phone = cashier.phone ? formatPhone(cashier.phone) : "";
  const email = visibleEmail(cashier.email);

  return (
    <>
      <PageHeader
        title={cashier.name}
        back={{ href: "/app/staff", label: "Karyawan" }}
        description={[
          cashier.isActive ? "Kasir aktif" : "Kasir nonaktif",
          phone,
          email,
        ]
          .filter(Boolean)
          .join(", ")}
        action={
          <CashierActions
            canEdit={!isReadOnlyStatus(subscription?.status)}
            cashier={{
              id: String(cashier.id),
              name: cashier.name,
              phone,
              email,
              isActive: cashier.isActive,
            }}
          />
        }
      />
      <div className="space-y-3 md:space-y-4">
        <StatStrip
          label="Aktivitas bulan ini"
          items={[
            { label: "Order bulan ini", value: activity.orderCount },
            {
              label: "Pembayaran bulan ini",
              value: formatRupiah(activity.paymentAmount),
              note: `${activity.paymentCount} kali dicatat`,
            },
          ]}
        />
        <section aria-labelledby="aktivitas" className="space-y-3 pt-3">
          <h2 id="aktivitas" className="font-bold">
            Aktivitas terbaru
          </h2>
          <DataList
            label="Aktivitas terbaru"
            columns={COLUMNS}
            rows={activity.history}
            rowKey={(item) => item.key}
            hrefFor={(item) => `/app/orders/${item.orderId}`}
            empty={
              <EmptyState framed={false} title="Belum ada aktivitas">
                Order dan pembayaran yang dicatat kasir ini muncul di sini.
              </EmptyState>
            }
          />
        </section>
      </div>
    </>
  );
}
