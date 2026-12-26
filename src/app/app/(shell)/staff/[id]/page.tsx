import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { CashierActions } from "@/components/app/staff-forms";
import { formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { cashierActivity, getCashier, visibleEmail } from "@/server/staff";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Karyawan" };

export default async function CashierPage({
  params,
}: PageProps<"/app/staff/[id]">) {
  const { db } = await requireTenantPage("owner");
  const id = idSchema.safeParse((await params).id);
  const cashier = id.success ? await getCashier(db, id.data) : null;
  if (!cashier) notFound();
  const activity = await cashierActivity(db, cashier.id);
  const phone = cashier.phone ? formatPhone(cashier.phone) : "";
  const email = visibleEmail(cashier.email);

  return (
    <>
      <PageHeader
        title={cashier.name}
        description={[
          cashier.isActive ? "Kasir aktif" : "Kasir nonaktif",
          phone,
          email,
        ]
          .filter(Boolean)
          .join(" · ")}
      />
      <div className="space-y-6">
        <CashierActions
          cashier={{
            id: String(cashier.id),
            name: cashier.name,
            phone,
            email,
            isActive: cashier.isActive,
          }}
        />
        <dl className="bg-card shadow-card grid gap-4 rounded-xl border p-4 tabular-nums sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground text-sm">
              Order dibuat bulan ini
            </dt>
            <dd className="text-2xl font-bold">{activity.orderCount}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">
              Pembayaran dicatat bulan ini ({activity.paymentCount} kali)
            </dt>
            <dd className="text-2xl font-bold">
              {formatRupiah(activity.paymentAmount)}
            </dd>
          </div>
        </dl>
        <section aria-labelledby="history">
          <h2 id="history" className="mb-3 font-semibold">
            Aktivitas terbaru
          </h2>
          {activity.history.length === 0 ? (
            <EmptyState title="Belum ada aktivitas">
              Order dan pembayaran yang dicatat kasir ini muncul di sini.
            </EmptyState>
          ) : (
            <ul className="bg-card shadow-card divide-y overflow-hidden rounded-xl border">
              {activity.history.map((item) => (
                <li key={item.key}>
                  <Link
                    href={`/app/orders/${item.orderId}`}
                    className="hover:bg-secondary focus-visible:ring-ring/50 flex items-start justify-between gap-3 p-4 tabular-nums outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
                  >
                    <span className="min-w-0">
                      <span className="block break-words">{item.text}</span>
                      <span className="text-muted-foreground text-sm">
                        {item.time}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium">{item.amount}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
