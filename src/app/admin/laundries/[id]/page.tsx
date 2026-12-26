import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LaundryActions } from "@/components/admin/actions";
import { SubscriptionBadge } from "@/components/admin/subscription-badge";
import { PageHeader } from "@/components/app/page-header";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { PAYMENT_STATUS_LABELS } from "@/lib/subscription";
import { getLaundry, ordersThisMonth, requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Laundry" };

const ROLES = {
  owner: "Pemilik",
  cashier: "Kasir",
  super_admin: "Admin",
} as const;
const ACTIONS: Record<string, string> = {
  "admin.payment_approved": "Menerima pembayaran",
  "admin.payment_rejected": "Menolak bukti bayar",
  "admin.subscription_extended": "Menambah masa aktif",
  "admin.laundry_suspended": "Menonaktifkan laundry",
  "admin.laundry_activated": "Mengaktifkan laundry",
};

function detail(changes: unknown) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return "";
  }
  const { plan, to, note } = changes as Record<string, unknown>;
  return [
    typeof plan === "string" && plan,
    typeof to === "string" && `sampai ${formatDate(new Date(to))}`,
    typeof note === "string" && note,
  ]
    .filter(Boolean)
    .join(", ");
}

export default async function LaundryPage({
  params,
}: PageProps<"/admin/laundries/[id]">) {
  const { db } = await requireAdminPage();
  const id = idSchema.safeParse((await params).id);
  const laundry = id.success ? await getLaundry(db, id.data) : null;
  if (!laundry) notFound();
  const [plans, orders] = await Promise.all([
    db.plan.findMany({
      orderBy: { priceMonthly: "asc" },
      select: { id: true, name: true },
    }),
    ordersThisMonth(db, [laundry.id]),
  ]);
  const { subscription } = laundry;
  const facts = [
    ...(subscription
      ? [
          [
            "Paket",
            subscription.status === "trial"
              ? "Masa coba"
              : subscription.plan.name,
          ],
          ["Berakhir", formatDate(subscription.endsAt)],
        ]
      : []),
    ["Pemilik", laundry.ownerName],
    ["Telepon", formatPhone(laundry.phone)],
    ["Email", laundry.email],
    ["Alamat", laundry.address ?? "Belum diisi"],
    ["Terdaftar", formatDate(laundry.createdAt)],
    ["Order bulan ini", String(orders.get(laundry.id) ?? 0)],
  ];

  return (
    <>
      <PageHeader
        title={laundry.name}
        action={
          <SubscriptionBadge
            status={subscription?.status}
            suspended={laundry.status === "suspended"}
          />
        }
      />
      <div className="space-y-8">
        <LaundryActions
          id={String(laundry.id)}
          name={laundry.name}
          isActive={laundry.status === "active"}
          planId={String(subscription?.plan.id ?? plans[0]?.id ?? "")}
          plans={plans.map((p) => ({ id: String(p.id), name: p.name }))}
        />
        <dl className="bg-card shadow-card grid gap-4 rounded-xl border p-4 tabular-nums sm:grid-cols-2 sm:p-6">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <List title="Pembayaran" empty="Belum pernah membayar.">
          {laundry.subscriptionPayments.map((p) => (
            <Row
              key={String(p.id)}
              title={`${p.plan.name} ${p.months} bulan`}
              note={`${formatDate(p.createdAt)}, ${PAYMENT_STATUS_LABELS[p.status].toLowerCase()}${p.note ? `: ${p.note}` : ""}`}
              value={formatRupiah(p.amount.toFixed(0))}
            />
          ))}
        </List>
        <List title="Akun" empty="Belum ada akun.">
          {laundry.users.map((u) => (
            <Row
              key={String(u.id)}
              title={u.name}
              note={
                u.lastLoginAt
                  ? `Terakhir masuk ${formatDateTime(u.lastLoginAt)}`
                  : "Belum pernah masuk"
              }
              value={`${ROLES[u.role]}${u.isActive ? "" : " (nonaktif)"}`}
            />
          ))}
        </List>
        <List title="Riwayat admin" empty="Belum ada tindakan admin.">
          {laundry.activityLogs.map((log) => (
            <Row
              key={String(log.id)}
              title={ACTIONS[log.action] ?? log.action}
              note={`${log.user.name}, ${formatDateTime(log.createdAt)}`}
              value={detail(log.changes)}
            />
          ))}
        </List>
      </div>
    </>
  );
}

function List({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children.length === 0 ? (
        <p className="text-muted-foreground text-sm">{empty}</p>
      ) : (
        <ul className="bg-card shadow-card divide-y rounded-xl border tabular-nums">
          {children}
        </ul>
      )}
    </section>
  );
}

function Row({
  title,
  note,
  value,
}: {
  title: string;
  note: string;
  value: string;
}) {
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 p-4">
      <span className="min-w-0">
        <span className="block font-medium break-words">{title}</span>
        <span className="text-muted-foreground block text-sm break-words">
          {note}
        </span>
      </span>
      <span className="min-w-0 break-words">{value}</span>
    </li>
  );
}
