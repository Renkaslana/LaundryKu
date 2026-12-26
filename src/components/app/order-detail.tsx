"use client";

import { ChevronDown, MessageCircle, Pencil, ReceiptText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OrderStatus, PaymentStatus } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { STATUS_FLOW, STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import {
  NotificationList,
  type NotificationRow,
  SendReceiptButton,
} from "./notification-list";
import { OrderActions, OwnerActions } from "./order-actions";
import { DeletePaymentButton } from "./payment-actions";
import { StatusBadge } from "./status-badge";

export type OrderDetailView = {
  id: string;
  code: string;
  customerId: string;
  customerName: string;
  phone: string;
  phoneText: string;
  status: OrderStatus;
  createdAt: string;
  timing: { text: string; late: boolean };
  paymentStatus: PaymentStatus;
  remaining: number;
  paid: number;
  subtotal: number;
  discount: number;
  total: number;
  notes: string | null;
  cancelReason: string | null;
  items: { id: string; name: string; detail: string; subtotal: number }[];
  payments: { id: string; summary: string; note: string }[];
  logs: { id: string; label: string; by: string; time: string }[];
  notifications: NotificationRow[];
  hasDevice: boolean;
  /** Nomor WhatsApp laundry terputus. */
  waDown: boolean;
  waOptOut: boolean;
  /** Nota bisa dikirim lewat WhatsApp laundry. */
  canSend: boolean;
  /** Menandai selesai mengabari pelanggan ini. */
  notify: boolean;
  /** Chat ke pelanggan dengan teks siap kirim; pengguna sendiri yang menekan kirim. */
  chat: {
    url: string;
    /** Teksnya terisi sesuai keadaan order. */
    filled: boolean;
    /** Cucian selesai dan tidak ada pesan otomatis yang memberi tahu pelanggan. */
    needed: boolean;
  };
  statusUrl: string;
  canWrite: boolean;
  canEdit: boolean;
  isOwner: boolean;
};

/** Panel kanan di laptop. Isinya dari alamat halaman, jadi bisa dibagikan. */
export function OrderDrawer({
  order,
  listHref,
}: {
  order: OrderDetailView | null;
  listHref: string;
}) {
  const router = useRouter();
  // Isi terakhir dipertahankan selama panel bergerak menutup.
  const [shown, setShown] = useState(order);
  if (order && order !== shown) setShown(order);
  // Langsung menutup, tidak menunggu jawaban server.
  const [closing, setClosing] = useState(false);
  if (!order && closing) setClosing(false);
  const openedFromList = useRef(order === null);

  function close() {
    setClosing(true);
    if (openedFromList.current) router.back();
    else router.replace(listHref, { scroll: false });
    openedFromList.current = true;
  }

  return (
    <Dialog
      open={order !== null && !closing}
      onOpenChange={(open) => !open && close()}
    >
      {shown && (
        <DialogContent
          variant="drawer"
          // Bawaannya memfokus lipatan riwayat, karena tautan dilewati.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).focus();
          }}
        >
          <DialogHeader className="gap-0 border-b pb-3">
            <DialogTitle>
              <OrderTitle order={shown} />
            </DialogTitle>
            <DialogDescription asChild>
              <div>
                <OrderSubtitle order={shown} />
              </div>
            </DialogDescription>
            <OrderLinks order={shown} className="mt-2" />
          </DialogHeader>
          <DialogBody className="px-0 pt-0 pb-0">
            <OrderBody key={shown.id} order={shown} />
          </DialogBody>
          <OrderActions key={shown.id} order={shown} className="border-t p-4" />
        </DialogContent>
      )}
    </Dialog>
  );
}

export function OrderTitle({ order }: { order: OrderDetailView }) {
  return (
    <Link
      href={`/app/customers/${order.customerId}`}
      className="focus-visible:ring-ring/50 -my-2.5 inline-block rounded-sm py-2.5 break-words underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
    >
      {order.customerName}
    </Link>
  );
}

export function OrderSubtitle({ order }: { order: OrderDetailView }) {
  return (
    <span className="tabular-nums">
      {order.code},{" "}
      <a
        href={`tel:+${order.phone}`}
        className="focus-visible:ring-ring/50 -my-3 inline-block rounded-sm py-3 whitespace-nowrap underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]"
      >
        {order.phoneText}
      </a>
    </span>
  );
}

export function OrderLinks({
  order,
  className,
}: {
  order: OrderDetailView;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {/* Saat perlu dikabari, tombolnya sudah ada di kotak aksi. */}
      {!(order.chat.needed && order.canWrite) && (
        <Button asChild variant="outline">
          <a href={order.chat.url} target="_blank" rel="noreferrer">
            <MessageCircle aria-hidden />
            {order.chat.filled ? "Kabari pelanggan" : "WhatsApp"}
          </a>
        </Button>
      )}
      <Button asChild variant="outline">
        <Link href={`/app/orders/${order.id}/receipt`}>
          <ReceiptText aria-hidden />
          Nota
        </Link>
      </Button>
      {order.canEdit && (
        <Button asChild variant="outline">
          <Link href={`/app/orders/${order.id}/edit`}>
            <Pencil aria-hidden />
            Ubah
          </Link>
        </Button>
      )}
    </div>
  );
}

const PART = "border-b px-5 py-4";

export function OrderBody({ order }: { order: OrderDetailView }) {
  const failed = order.notifications.filter((n) => n.canResend).length;
  return (
    <>
      <section aria-label="Status cucian" className={PART}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <StatusBadge status={order.status} />
          <p
            className={cn(
              "text-sm tabular-nums",
              order.timing.late
                ? "text-destructive font-semibold"
                : "text-muted-foreground",
            )}
          >
            {order.timing.text}
          </p>
        </div>
        {order.status === "cancelled" ? (
          order.cancelReason && (
            <p className="mt-3 break-words">
              Alasan batal: {order.cancelReason}
            </p>
          )
        ) : (
          <StageBar status={order.status} />
        )}
      </section>

      <section
        aria-label="Tagihan"
        id="pembayaran"
        className={cn(PART, "tabular-nums")}
      >
        <ul className="space-y-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4">
              <div className="min-w-0">
                <p className="break-words">{item.name}</p>
                <p className="text-muted-foreground text-sm">{item.detail}</p>
              </div>
              <p className="shrink-0 font-semibold">
                {formatRupiah(item.subtotal)}
              </p>
            </li>
          ))}
        </ul>
        {order.notes && (
          <p className="bg-secondary mt-4 rounded-md p-3 text-sm break-words whitespace-pre-line">
            {order.notes}
          </p>
        )}
        <dl className="mt-4 space-y-1">
          {order.discount > 0 && (
            <>
              <Amount label="Subtotal" value={formatRupiah(order.subtotal)} />
              <Amount
                label="Diskon"
                value={`−${formatRupiah(order.discount)}`}
              />
            </>
          )}
          {(order.paid > 0 || order.status === "cancelled") && (
            <Amount label="Total" value={formatRupiah(order.total)} />
          )}
        </dl>
        {order.payments.length > 0 && (
          <ul className="mt-1" aria-label="Pembayaran">
            {order.payments.map((payment) => (
              <li key={payment.id} className="flex items-center gap-2 py-1">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{payment.summary}</p>
                  <p className="text-muted-foreground text-sm break-words">
                    {payment.note}
                  </p>
                </div>
                {order.isOwner && order.canWrite && (
                  <DeletePaymentButton
                    id={payment.id}
                    summary={payment.summary}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {order.status !== "cancelled" &&
          (order.remaining > 0 ? (
            <div className="text-payment-partial mt-3 flex items-baseline justify-between gap-4 font-bold">
              <p>Sisa tagihan</p>
              <p className="text-xl">{formatRupiah(order.remaining)}</p>
            </div>
          ) : (
            <div className="text-status-done mt-3 flex items-baseline justify-between gap-4 font-bold">
              <p>Lunas</p>
              <p className="text-xl">{formatRupiah(order.total)}</p>
            </div>
          ))}
      </section>

      <Fold
        title={
          order.hasDevice || order.notifications.length > 0
            ? "Riwayat dan pesan WhatsApp"
            : "Riwayat status"
        }
        note={failed > 0 && `${failed} pesan gagal`}
      >
        <ol className="space-y-3">
          {order.logs.map((log) => (
            <li key={log.id} className="flex justify-between gap-4 text-sm">
              <p className="min-w-0 break-words">
                <span className="font-semibold">{log.label}</span>{" "}
                <span className="text-muted-foreground">oleh {log.by}</span>
              </p>
              <span className="text-muted-foreground shrink-0 tabular-nums">
                {log.time}
              </span>
            </li>
          ))}
        </ol>
        {order.notifications.length > 0 && (
          <NotificationList rows={order.notifications} />
        )}
        {order.waOptOut && (
          <p className="text-muted-foreground text-sm">
            Pelanggan ini tidak ingin menerima WhatsApp.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {order.canSend && <SendReceiptButton orderId={order.id} />}
          <CopyButton text={order.statusUrl}>Salin link status</CopyButton>
        </div>
      </Fold>

      {order.canWrite &&
        order.status !== "cancelled" &&
        (order.isOwner ? (
          <Fold title="Koreksi pemilik">
            <OwnerActions order={order} />
          </Fold>
        ) : (
          <p className="text-muted-foreground px-5 py-4 text-sm">
            Salah menekan status, salah mencatat pembayaran, atau order batal?
            Minta pemilik memperbaikinya.
          </p>
        ))}
    </>
  );
}

function StageBar({ status }: { status: OrderStatus }) {
  const current = STATUS_FLOW.findIndex((s) => s === status);
  return (
    <ol
      aria-label="Tahap cucian"
      className="mt-3 grid grid-cols-5 gap-1 text-xs"
    >
      {STATUS_FLOW.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          className={cn(
            "border-t-4 pt-1.5",
            index <= current ? "border-primary" : "border-border",
            index === current
              ? "text-foreground font-semibold"
              : "text-muted-foreground",
          )}
        >
          {STATUS_LABELS[step]}
        </li>
      ))}
    </ol>
  );
}

function Amount({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-muted-foreground flex justify-between gap-4 text-sm">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Fold({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <details className="group border-b last:border-b-0">
      <summary className="hover:bg-secondary/70 focus-visible:ring-ring/50 flex min-h-13 cursor-pointer list-none items-center gap-3 px-5 font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-inset [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{title}</span>
        {note && <span className="text-destructive text-sm">{note}</span>}
        <ChevronDown
          className="size-5 shrink-0 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      <div className="space-y-4 px-5 pt-1 pb-5">{children}</div>
    </details>
  );
}
