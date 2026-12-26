import { Pencil, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OwnerActions, StatusActions } from "@/components/app/order-actions";
import {
  NotificationList,
  SendReceiptButton,
} from "@/components/app/notification-list";
import { PageHeader } from "@/components/app/page-header";
import {
  DeletePaymentButton,
  PaymentButton,
} from "@/components/app/payment-actions";
import { PaymentLabel } from "@/components/app/payment-badge";
import { CopyButton } from "@/components/copy-button";
import { METHOD_LABELS } from "@/lib/payment";
import { getWaDevice, listNotifications } from "@/server/queries";
import { statusUrl } from "@/server/receipt";
import { StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import {
  formatDateTime,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { EDITABLE_STATUSES, STATUS_LABELS } from "@/lib/order-status";
import { formatPhone } from "@/lib/phone";
import { idSchema } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { currentSubscription } from "@/server/plan";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Detail order" };

export default async function OrderPage({
  params,
  searchParams,
}: PageProps<"/app/orders/[id]">) {
  const { db, user } = await requireTenantPage("owner", "cashier");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const order = await db.order.findUnique({
    where: { id: id.data, deletedAt: null },
    include: {
      customer: true,
      items: { orderBy: { id: "asc" } },
      payments: {
        orderBy: { id: "asc" },
        include: { receivedBy: { select: { name: true } } },
      },
      statusLogs: {
        orderBy: { id: "desc" },
        include: { changedBy: { select: { name: true } } },
      },
    },
  });
  if (!order) notFound();
  const [device, notifications, subscription] = await Promise.all([
    getWaDevice(db),
    listNotifications(db, { orderId: order.id }),
    currentSubscription(db),
  ]);
  // Langganan habis: tombol yang pasti ditolak server tidak ditampilkan.
  const canWrite = !isReadOnlyStatus(subscription?.status);
  const { waOptOut } = order.customer;
  const canSend =
    canWrite && device && !waOptOut && order.status !== "cancelled";
  const orderId = String(order.id);
  const remaining = Number(order.total) - Number(order.paidAmount);
  const payable = order.status !== "cancelled" && remaining > 0;
  const editable = EDITABLE_STATUSES.includes(order.status);

  return (
    <>
      <PageHeader
        title={order.code}
        description={`Masuk ${formatDateTime(order.createdAt)}`}
        action={
          <div className="flex gap-2">
            {editable && canWrite && (
              <Button asChild variant="outline">
                <Link href={`/app/orders/${orderId}/edit`}>
                  <Pencil aria-hidden />
                  Ubah
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href={`/app/orders/${orderId}/receipt`}>
                <ReceiptText aria-hidden />
                Nota
              </Link>
            </Button>
          </div>
        }
      />
      <div className="space-y-6">
        <section className="bg-card shadow-card space-y-4 rounded-xl border p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge status={order.status} />
            {editable && (
              <p className="text-muted-foreground text-sm">
                Estimasi selesai {formatDateTime(order.estimatedDoneAt)}
              </p>
            )}
          </div>
          {order.cancelReason && <p>Alasan batal: {order.cancelReason}</p>}
          {canWrite && <StatusActions id={orderId} status={order.status} />}
        </section>

        <section className="bg-card shadow-card rounded-xl border p-4 sm:p-6">
          <Link
            href={`/app/customers/${order.customer.id}`}
            className="font-semibold break-words underline-offset-4 hover:underline"
          >
            {order.customer.name}
          </Link>
          <p className="text-muted-foreground text-sm tabular-nums">
            {formatPhone(order.customer.phone)}
          </p>
          <ul className="mt-4 divide-y border-y">
            {order.items.map((item) => (
              <li
                key={String(item.id)}
                className="flex justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="break-words">{item.serviceName}</p>
                  <p className="text-muted-foreground text-sm tabular-nums">
                    {formatQty(item.qty.toString())} {UNIT_LABELS[item.unit]} ×{" "}
                    {formatRupiah(item.price.toFixed(0))}
                  </p>
                </div>
                <p className="shrink-0 tabular-nums">
                  {formatRupiah(item.subtotal.toFixed(0))}
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 tabular-nums">
            {!order.discount.isZero() && (
              <>
                <Row label="Subtotal" value={order.subtotal.toFixed(0)} />
                <Row label="Diskon" value={order.discount.toFixed(0)} minus />
              </>
            )}
            <div className="flex justify-between text-lg font-bold">
              <dt>Total</dt>
              <dd>{formatRupiah(order.total.toFixed(0))}</dd>
            </div>
          </dl>
          {order.notes && (
            <p className="bg-secondary mt-4 rounded-lg p-3 break-words whitespace-pre-line">
              {order.notes}
            </p>
          )}
        </section>

        {order.status !== "cancelled" && (
          <section className="bg-card shadow-card space-y-4 rounded-xl border p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-semibold">Pembayaran</h2>
              <PaymentLabel status={order.paymentStatus} />
            </div>
            {order.payments.length > 0 && (
              <ul className="divide-y border-y">
                {order.payments.map((payment) => {
                  const amount = formatRupiah(payment.amount.toFixed(0));
                  const method = METHOD_LABELS[payment.method];
                  return (
                    <li
                      key={String(payment.id)}
                      className="flex items-center gap-2 py-3 tabular-nums"
                    >
                      <div className="min-w-0 flex-1">
                        <p>
                          {method}{" "}
                          <span className="font-semibold">{amount}</span>
                        </p>
                        <p className="text-muted-foreground text-sm break-words">
                          {formatDateTime(payment.paidAt)} oleh{" "}
                          {payment.receivedBy.name}
                          {payment.change && !payment.change.isZero() && (
                            <>
                              , kembalian{" "}
                              {formatRupiah(payment.change.toFixed(0))}
                            </>
                          )}
                        </p>
                      </div>
                      {user.role === "owner" && canWrite && (
                        <DeletePaymentButton
                          id={String(payment.id)}
                          summary={`${method} ${amount}`}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {payable && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p>
                  Sisa tagihan{" "}
                  <span className="text-lg font-bold tabular-nums">
                    {formatRupiah(remaining)}
                  </span>
                </p>
                {canWrite && (
                  <PaymentButton
                    orderId={orderId}
                    remaining={remaining}
                    initialOpen={(await searchParams).bayar === "1"}
                  />
                )}
              </div>
            )}
          </section>
        )}

        {(device || notifications.length > 0) && (
          <section className="bg-card shadow-card space-y-4 rounded-xl border p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">WhatsApp</h2>
              {canSend && <SendReceiptButton orderId={orderId} />}
            </div>
            {waOptOut && (
              <p className="text-muted-foreground text-sm">
                Pelanggan ini tidak ingin menerima WhatsApp.
              </p>
            )}
            {notifications.length > 0 ? (
              <NotificationList
                rows={notifications.map((row) => ({
                  ...row,
                  canResend: row.canResend && canWrite,
                }))}
              />
            ) : (
              !waOptOut && (
                <p className="text-muted-foreground text-sm">
                  Belum ada pesan untuk order ini.
                </p>
              )
            )}
          </section>
        )}

        <section className="bg-card shadow-card rounded-xl border p-4 sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Riwayat status</h2>
            <CopyButton text={statusUrl(order.publicToken)}>
              Salin link status
            </CopyButton>
          </div>
          <ol className="space-y-3">
            {order.statusLogs.map((log) => (
              <li key={String(log.id)} className="flex justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium">{STATUS_LABELS[log.toStatus]}</p>
                  <p className="text-muted-foreground text-sm break-words">
                    oleh {log.changedBy.name}
                  </p>
                </div>
                <time
                  dateTime={log.createdAt.toISOString()}
                  className="text-muted-foreground shrink-0 text-sm tabular-nums"
                >
                  {formatDateTime(log.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        </section>

        {user.role === "owner" && canWrite && (
          <OwnerActions id={orderId} code={order.code} status={order.status} />
        )}
      </div>
    </>
  );
}

function Row({
  label,
  value,
  minus,
}: {
  label: string;
  value: string;
  minus?: boolean;
}) {
  return (
    <div className="text-muted-foreground flex justify-between">
      <dt>{label}</dt>
      <dd>
        {minus && "−"}
        {formatRupiah(value)}
      </dd>
    </div>
  );
}
