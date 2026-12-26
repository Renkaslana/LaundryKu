import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { LaundryActions } from "@/components/admin/actions";
import {
  ContactButton,
  ownerMessage,
} from "@/components/admin/laundry-columns";
import { StateBadge } from "@/components/admin/state-badge";
import { Panel } from "@/components/app/home-panel";
import { PageHeader } from "@/components/app/page-header";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, formatRupiah } from "@/lib/format";
import { daysLeftText } from "@/lib/laundry-list";
import { daysBetween, wibDay } from "@/lib/period";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { PAYMENT_STATUS_LABELS } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { getLaundry, ordersThisMonth, requireAdminPage } from "@/server/admin";

type Props = PageProps<"/admin/laundries/[id]">;

/** Dipakai judul tab dan isinya dalam satu permintaan. */
const load = cache(async (rawId: string) => {
  const { db } = await requireAdminPage();
  const id = idSchema.safeParse(rawId);
  return { db, laundry: id.success ? await getLaundry(db, id.data) : null };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { laundry } = await load((await params).id);
  return { title: laundry?.name ?? "Tidak ditemukan" };
}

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

function logDetail(changes: unknown) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    return "";
  }
  const { kind, plan, from, to, note } = changes as Record<string, unknown>;
  const day = (value: unknown) =>
    typeof value === "string" ? formatDate(new Date(value)) : null;
  return [
    kind === "trial" ? "Masa coba" : typeof plan === "string" && plan,
    day(to) && (day(from) ? `${day(from)} menjadi ${day(to)}` : day(to)),
    typeof note === "string" && note,
  ]
    .filter(Boolean)
    .join(", ");
}

export default async function LaundryPage({ params }: Props) {
  const { db, laundry } = await load((await params).id);
  if (!laundry) notFound();
  const [plans, orders] = await Promise.all([
    db.plan.findMany({
      orderBy: { priceMonthly: "asc" },
      select: { id: true, name: true },
    }),
    ordersThisMonth(db, [laundry.id]),
  ]);
  const { subscription, state, waDevice, paid } = laundry;
  const owner = laundry.users.find((u) => u.role === "owner");
  const pending = laundry.subscriptionPayments.find(
    (p) => p.status === "pending",
  );
  const daysLeft = subscription
    ? daysBetween(wibDay(new Date()), wibDay(subscription.endsAt))
    : null;
  const suspended = laundry.status === "suspended";
  const suspension = suspended
    ? laundry.activityLogs.find((l) => l.action === "admin.laundry_suspended")
    : undefined;

  const condition: Fact[] = [
    ...(subscription
      ? [
          ...(subscription.status === "active" || paid
            ? [{ label: "Paket", value: subscription.plan.name }]
            : []),
          {
            label: "Berakhir",
            value: `${formatDate(subscription.endsAt)}, ${daysLeftText(daysLeft!)}`,
            bad: daysLeft! < 0,
          },
        ]
      : []),
    {
      label: "Order terakhir",
      value: laundry.lastOrderAt
        ? `${formatDateTime(laundry.lastOrderAt)}, ${orders.get(laundry.id) ?? 0} order bulan ini`
        : "Belum pernah mencatat order",
      bad: !laundry.lastOrderAt,
    },
    {
      label: "Pemilik terakhir masuk",
      value: owner?.lastLoginAt
        ? formatDateTime(owner.lastLoginAt)
        : "Belum pernah masuk",
      bad: !owner?.lastLoginAt,
    },
    {
      label: "WhatsApp otomatis",
      value: !waDevice
        ? "Belum dipasang"
        : waDevice.status === "connected"
          ? "Tersambung"
          : "Terputus",
      bad: waDevice?.status === "disconnected",
    },
    {
      label: "Persiapan",
      value: !laundry.onboardedAt
        ? "Panduan awal belum selesai"
        : laundry.activeServices === 0
          ? "Belum ada layanan aktif"
          : `${laundry.activeServices} layanan aktif`,
      bad: !laundry.onboardedAt || laundry.activeServices === 0,
    },
  ];
  const identity: Fact[] = [
    { label: "Pemilik", value: laundry.ownerName },
    {
      label: "Telepon",
      value: (
        <a href={`tel:+${laundry.phone}`} className={LINK}>
          {formatPhone(laundry.phone)}
        </a>
      ),
    },
    {
      label: "Email",
      value: (
        <>
          <a href={`mailto:${laundry.email}`} className={LINK}>
            {laundry.email}
          </a>
          {state === "unverified" && " (belum diverifikasi)"}
        </>
      ),
    },
    { label: "Alamat", value: laundry.address ?? "Belum diisi" },
    { label: "Terdaftar", value: formatDate(laundry.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title={laundry.name}
        back={{ href: "/admin/laundries", label: "daftar laundry" }}
        action={
          <div className="flex flex-wrap gap-2">
            <ContactButton
              phone={laundry.phone}
              name={laundry.name}
              text={ownerMessage({
                ownerName: laundry.ownerName,
                name: laundry.name,
                endsAt:
                  daysLeft !== null &&
                  daysLeft <= 7 &&
                  (state === "trial" || state === "active")
                    ? subscription?.endsAt
                    : undefined,
                paid: state === "active",
              })}
            />
            <LaundryActions
              id={String(laundry.id)}
              name={laundry.name}
              isActive={!suspended}
              current={
                subscription
                  ? {
                      status: subscription.status,
                      endsAt: subscription.endsAt,
                      planId: String(subscription.plan.id),
                      planName: subscription.plan.name,
                      paid,
                    }
                  : null
              }
              plans={plans.map((p) => ({ id: String(p.id), name: p.name }))}
            />
          </div>
        }
      />
      <div className="space-y-4">
        {suspended ? (
          <Banner tone="danger" title="Laundry ini dinonaktifkan.">
            {suspension &&
              `${formatDate(suspension.createdAt)}: ${logDetail(suspension.changes) || "alasannya tidak dicatat"}`}
          </Banner>
        ) : (
          pending && (
            <Banner
              tone="info"
              title={`Bukti bayar ${formatRupiah(pending.amount.toFixed(0))} menunggu diperiksa`}
              action={
                <Button asChild>
                  <Link href="/admin/subscription-payments">Periksa</Link>
                </Button>
              }
            />
          )
        )}
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Keadaan">
            <Facts
              facts={[
                {
                  label: "Status",
                  value: (
                    <StateBadge state={state} status={subscription?.status} />
                  ),
                },
                ...condition,
              ]}
            />
          </Panel>
          <Panel title="Identitas">
            <Facts facts={identity} />
          </Panel>
          <Panel title="Pembayaran langganan">
            <Rows empty="Belum pernah membayar.">
              {laundry.subscriptionPayments.map((p) => (
                <Row
                  key={String(p.id)}
                  title={`${p.plan.name} ${p.months} bulan`}
                  note={`${formatDate(p.createdAt)}, ${PAYMENT_STATUS_LABELS[p.status].toLowerCase()}${p.note ? `: ${p.note}` : ""}`}
                  value={formatRupiah(p.amount.toFixed(0))}
                />
              ))}
            </Rows>
          </Panel>
          <Panel title="Akun">
            <Rows empty="Belum ada akun.">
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
            </Rows>
          </Panel>
        </div>
        <Panel title="Riwayat admin">
          <Rows empty="Belum ada tindakan admin.">
            {laundry.activityLogs.map((log) => (
              <Row
                key={String(log.id)}
                title={ACTIONS[log.action] ?? log.action}
                note={`${log.user.name}, ${formatDateTime(log.createdAt)}`}
                value={logDetail(log.changes)}
              />
            ))}
          </Rows>
        </Panel>
      </div>
    </>
  );
}

const LINK =
  "focus-visible:ring-ring/50 -my-2.5 inline-block rounded-sm py-2.5 font-semibold underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]";

/** `bad`: mungkin penyebab laundry ini tidak jalan. */
type Fact = { label: string; value: ReactNode; bad?: boolean };

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="divide-y tabular-nums">
      {facts.map(({ label, value, bad }) => (
        <div
          key={label}
          className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 lg:px-5"
        >
          <dt className="text-muted-foreground text-sm">{label}</dt>
          <dd
            className={cn(
              "min-w-0 break-words sm:text-right",
              bad && "text-payment-partial font-semibold",
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Rows({ empty, children }: { empty: string; children: ReactNode[] }) {
  return children.length === 0 ? (
    <p className="text-muted-foreground px-4 py-4 lg:px-5">{empty}</p>
  ) : (
    <ul className="divide-y tabular-nums">{children}</ul>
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
    <li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-4 py-3 lg:px-5">
      <span className="min-w-0">
        <span className="block font-semibold break-words">{title}</span>
        <span className="text-muted-foreground block text-sm break-words">
          {note}
        </span>
      </span>
      <span className="min-w-0 break-words">{value}</span>
    </li>
  );
}
