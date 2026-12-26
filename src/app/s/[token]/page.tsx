import { Check, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PaymentText } from "@/components/app/payment-text";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import type { OrderStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { getPublicOrder } from "@/server/public-order";

// Token di URL adalah kuncinya: jangan terindeks dan jangan bocor lewat header Referer.
export const metadata: Metadata = {
  title: "Status cucian",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const HEADLINES: Record<OrderStatus, string> = {
  received: "Cucian sudah kami terima",
  washing: "Cucian sedang dicuci",
  ironing: "Cucian sedang disetrika",
  done: "Cucian siap diambil",
  picked_up: "Cucian sudah diambil",
  cancelled: "Order ini dibatalkan",
};

export default async function StatusPage({ params }: PageProps<"/s/[token]">) {
  await connection(); // status harus selalu terbaru, jangan pernah dari cache
  const order = await getPublicOrder((await params).token);
  if (!order) notFound();
  const { laundry } = order;
  const inProgress = ["received", "washing", "ironing"].includes(order.status);
  const waText = encodeURIComponent(
    `Halo ${laundry.name}, saya mau tanya cucian dengan nota ${order.code}.`,
  );

  return (
    <div className="app-theme">
      <header className="bg-card border-b">
        <div className="mx-auto flex min-h-16 max-w-md items-center gap-3 px-4 py-3">
          {laundry.logoPath && (
            // eslint-disable-next-line @next/next/no-img-element -- sudah dikompres saat upload
            <img
              src={`/api/files/${laundry.logoPath}`}
              alt=""
              className="size-12 shrink-0 rounded-lg border object-contain p-1"
            />
          )}
          <div className="min-w-0">
            <p className="font-bold break-words">{laundry.name}</p>
            <p className="text-muted-foreground text-sm tabular-nums">
              {order.code} · {order.customerName}
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md space-y-4 px-4 py-4 pb-8">
        <section className="bg-card shadow-card rounded-xl border p-5">
          <h1 className="text-2xl font-bold tracking-tight text-balance">
            {HEADLINES[order.status]}
          </h1>
          {inProgress && (
            <p className="text-muted-foreground mt-1">
              Perkiraan selesai {order.estimatedDoneAt}
            </p>
          )}
          {order.status === "done" && laundry.openingHours && (
            <p className="text-muted-foreground mt-1">
              Jam buka: {laundry.openingHours}
            </p>
          )}
          {order.timeline.length > 0 && (
            <ol className="mt-5">
              {order.timeline.map(({ status, state, at }, i) => (
                <li
                  key={status}
                  aria-current={state === "current" ? "step" : undefined}
                  className="relative flex gap-3 pb-5 last:pb-0"
                >
                  {i < order.timeline.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-6 left-3 h-full w-0.5 -translate-x-1/2",
                        state === "done" ? "bg-primary" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "bg-card relative flex size-6 shrink-0 items-center justify-center rounded-full border-2",
                      state !== "upcoming" && "border-primary",
                      state === "done" && "bg-primary text-primary-foreground",
                    )}
                  >
                    {state === "done" && <Check className="size-3.5" />}
                    {state === "current" && (
                      <span className="bg-primary size-2.5 rounded-full" />
                    )}
                  </span>
                  <span
                    className={cn(
                      "flex min-w-0 flex-1 justify-between gap-3",
                      state === "current" && "font-semibold",
                      state === "upcoming" && "text-muted-foreground",
                    )}
                  >
                    {STATUS_LABELS[status]}
                    {at && (
                      <span className="text-muted-foreground shrink-0 text-sm font-normal tabular-nums">
                        {at}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="bg-card shadow-card rounded-xl border p-5 tabular-nums">
          <h2 className="mb-3 font-bold">Rincian</h2>
          <ul className="space-y-2">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4">
                <span className="min-w-0 break-words">
                  {item.name}{" "}
                  <span className="text-muted-foreground">{item.qty}</span>
                </span>
                <span className="shrink-0">{item.subtotal}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t pt-3">
            {order.discount && <Row label="Diskon">−{order.discount}</Row>}
            <Row label="Total" strong>
              {order.total}
            </Row>
            {order.status !== "cancelled" && (
              <>
                {order.paid && <Row label="Sudah dibayar">{order.paid}</Row>}
                <Row label="Pembayaran">
                  <PaymentText
                    status={order.paymentStatus}
                    className="text-base"
                  />
                </Row>
              </>
            )}
          </dl>
        </section>

        {order.remaining && (
          <section className="bg-card shadow-card rounded-xl border p-5">
            <h2 className="font-bold">
              {order.paid ? "Sisa tagihan" : "Tagihan"}{" "}
              <span className="tabular-nums">{order.remaining}</span>
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              {laundry.qrisPath || laundry.bankAccountNumber
                ? `Bisa dibayar sekarang atau saat mengambil cucian. Dana langsung masuk ke ${laundry.name}.`
                : "Bisa dibayar saat mengambil cucian."}
            </p>
            {laundry.qrisPath && (
              // eslint-disable-next-line @next/next/no-img-element -- sudah dikompres saat upload
              <img
                src={`/api/files/${laundry.qrisPath}`}
                alt={`Kode QRIS ${laundry.name}`}
                className="mx-auto mt-4 w-full max-w-72 rounded-lg border bg-white p-2"
              />
            )}
            {laundry.bankAccountNumber && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="text-muted-foreground text-sm">
                    Transfer {laundry.bankName}
                  </p>
                  <p className="font-semibold break-all tabular-nums">
                    {laundry.bankAccountNumber}
                  </p>
                  <p className="text-sm break-words">
                    a.n. {laundry.bankAccountName}
                  </p>
                </div>
                <CopyButton text={laundry.bankAccountNumber}>Salin</CopyButton>
              </div>
            )}
          </section>
        )}

        <Button asChild variant="outline" size="lg" className="w-full">
          <a
            href={`https://wa.me/${laundry.phone}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle aria-hidden />
            Tanya lewat WhatsApp
          </a>
        </Button>
        {laundry.address && (
          <p className="text-muted-foreground text-center text-sm break-words whitespace-pre-line">
            {laundry.address}
          </p>
        )}
      </main>
    </div>
  );
}

function Row({
  label,
  strong,
  children,
}: {
  label: string;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex justify-between gap-4",
        strong && "text-lg font-bold",
      )}
    >
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
