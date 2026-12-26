import { CircleAlert } from "lucide-react";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/format";
import { daysBetween, wibDay } from "@/lib/period";
import { GRACE_DAYS, isReadOnlyStatus } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { RenewLink } from "./renew-link";

/** Tampil di semua halaman: tujuh hari terakhir (pemilik), masa tenggang, dan mode baca saja. */
export function SubscriptionBanner({
  subscription,
  isOwner,
}: {
  subscription: { status: SubscriptionStatus; endsAt: Date } | null;
  isOwner: boolean;
}) {
  const status = subscription?.status;
  const isReadOnly = isReadOnlyStatus(status);
  let title: string;
  let text: string;
  if (isReadOnly) {
    title = "Langganan habis.";
    text =
      "Data tetap aman dan bisa dilihat, tetapi order baru dan perubahan tidak bisa disimpan.";
  } else if (status === "grace") {
    const until = new Date(
      subscription!.endsAt.getTime() + GRACE_DAYS * 86_400_000,
    );
    title = `Langganan berakhir ${formatDate(subscription!.endsAt)}.`;
    text = `Order masih bisa dicatat sampai ${formatDate(until)}.`;
  } else {
    const days = daysBetween(wibDay(new Date()), wibDay(subscription!.endsAt));
    if (!isOwner || days > 7) return null;
    title =
      days === 0
        ? "Langganan berakhir hari ini."
        : `Langganan berakhir ${days} hari lagi.`;
    text = "Perpanjang sekarang, sisa harinya tidak hangus.";
  }
  return (
    <div
      role="status"
      className={cn(
        "mb-6 flex flex-wrap items-center gap-3 rounded-xl border p-4",
        isReadOnly
          ? "border-destructive/30 bg-status-cancelled-soft"
          : "border-warning/50 bg-payment-partial-soft",
      )}
    >
      <CircleAlert
        className={cn(
          "size-5 shrink-0",
          isReadOnly ? "text-destructive" : "text-payment-partial",
        )}
        aria-hidden
      />
      <p className="min-w-0 flex-1 basis-56">
        <span className="font-semibold">{title}</span> {text}
        {!isOwner && " Beri tahu pemilik."}
      </p>
      {isOwner && <RenewLink />}
    </div>
  );
}
