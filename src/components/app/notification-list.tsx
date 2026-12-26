"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type {
  NotificationEvent,
  NotificationStatus,
} from "@/generated/prisma/enums";
import type { ActionResult } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { MESSAGE_EVENTS, NOTIFICATION_LABELS } from "@/lib/whatsapp";
import { resendNotification, sendReceipt } from "@/server/actions/whatsapp";
import { callAction } from "./form";

export type NotificationRow = {
  id: string;
  event: NotificationEvent;
  status: NotificationStatus;
  error: string | null;
  time: string;
  order: { id: string; code: string; customerName: string } | null;
  canResend: boolean;
};

const COLORS: Record<NotificationStatus, string> = {
  queued: "text-muted-foreground",
  sent: "text-status-done",
  failed: "text-destructive",
};

/** `showOrder` untuk riwayat seluruh laundry; di detail order tidak perlu. */
export function NotificationList({
  rows,
  showOrder,
}: {
  rows: NotificationRow[];
  showOrder?: boolean;
}) {
  return (
    <ul className="divide-y border-y tabular-nums">
      {rows.map((row) => (
        <li key={row.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="break-words">
              {row.event === "subscription_reminder"
                ? "Pengingat langganan"
                : MESSAGE_EVENTS[row.event].label}
              {showOrder && row.order && (
                <>
                  {" "}
                  untuk{" "}
                  <Link
                    href={`/app/orders/${row.order.id}`}
                    className="-my-3 inline-block py-3 font-semibold underline-offset-4 hover:underline"
                  >
                    {row.order.customerName} ({row.order.code})
                  </Link>
                </>
              )}
            </p>
            <p className="text-muted-foreground text-sm break-words">
              <span className={cn("font-semibold", COLORS[row.status])}>
                {NOTIFICATION_LABELS[row.status]}
              </span>{" "}
              <span className="tabular-nums">{row.time}</span>
              {row.error && `. ${row.error}`}
            </p>
          </div>
          {row.canResend && (
            <SendButton action={() => resendNotification(row.id)}>
              Kirim ulang
            </SendButton>
          )}
        </li>
      ))}
    </ul>
  );
}

export function SendReceiptButton({
  orderId,
  label = "Kirim nota",
}: {
  orderId: string;
  label?: string;
}) {
  return <SendButton action={() => sendReceipt(orderId)}>{label}</SendButton>;
}

function SendButton({
  action,
  children,
}: {
  action: () => Promise<ActionResult>;
  children: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      className="shrink-0"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await callAction(action);
          if (result.ok) toast.success("Pesan masuk antrean kirim");
          else toast.error(result.error);
        })
      }
    >
      {pending ? "Memproses…" : children}
    </Button>
  );
}
