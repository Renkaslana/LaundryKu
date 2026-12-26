"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MessageCircle } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { OrderStatus } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import {
  orderSteps,
  STATUS_ACTIONS,
  STATUS_FLOW,
  STATUS_LABELS,
} from "@/lib/order-status";
import { type CancelInput, cancelSchema } from "@/lib/schemas";
import {
  doneNotice,
  statusEffects,
  type StatusTarget,
} from "@/lib/status-effects";
import { cn } from "@/lib/utils";
import { cancelOrder, changeOrderStatus } from "@/server/actions/orders";
import { callAction, SubmitButton, submitTo, TextareaField } from "./form";
import { PaymentDialog } from "./payment-actions";

type OrderTarget = StatusTarget & {
  id: string;
  code: string;
  customerName: string;
  paid: number;
  canSend: boolean;
  waDown: boolean;
  canWrite: boolean;
  chat: { url: string; filled: boolean; needed: boolean };
};

/**
 * Tindakan menurut keadaan order: satu tombol utama, sisanya di bawahnya. Tetap dirender walau
 * tidak ada tombol lagi, karena layar "Pembayaran tersimpan" ada di dalamnya.
 */
export function OrderActions({
  order,
  initialPay = false,
  className,
}: {
  order: OrderTarget;
  /** Pembayaran langsung terbuka setelah order baru disimpan (§7.2). */
  initialPay?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const steps = order.canWrite
    ? orderSteps(order.status, order.remaining > 0)
    : [];
  const { pending, change, pay, dialog } = useOrderSteps(order, {
    initialPay: initialPay && steps.includes("pay"),
    onPayClosed: () => {
      // Buang ?bayar=1 supaya dialog tidak terbuka lagi saat halaman dimuat ulang.
      if (initialPay) router.replace(pathname, { scroll: false });
    },
  });
  const tellsCustomer =
    steps.includes("done") && statusEffects([order], "done").messages > 0;
  return (
    <>
      {steps.length > 0 && (
        <div className={className}>
          {order.chat.needed && (
            <Button asChild variant="outline" size="lg" className="mb-2 w-full">
              <a href={order.chat.url} target="_blank" rel="noreferrer">
                <MessageCircle aria-hidden />
                Kabari sudah selesai
              </a>
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {steps.map((step, index) => (
              <Button
                key={step}
                size="lg"
                variant={index === 0 ? "default" : "outline"}
                disabled={pending}
                className={cn(
                  "px-3 max-md:text-sm",
                  // HP: dua tombol berdampingan. Selain itu tombol utama selebar panel.
                  steps.length === 2
                    ? "md:col-span-2"
                    : index === 0 && "col-span-2",
                )}
                onClick={() => (step === "pay" ? pay() : change(step))}
              >
                {step === "pay"
                  ? index === 0
                    ? "Terima pembayaran"
                    : "Catat pembayaran"
                  : STATUS_ACTIONS[step]}
              </Button>
            ))}
          </div>
          {tellsCustomer && (
            <p className="text-muted-foreground mt-2 text-center text-[0.8125rem]">
              {doneNotice(order.waDown)}
            </p>
          )}
        </div>
      )}
      {dialog}
    </>
  );
}

/** Order yang belum lunas ditanyakan dulu sebelum ditandai diambil. */
function useOrderSteps(
  order: OrderTarget,
  {
    initialPay = false,
    onPayClosed,
  }: { initialPay?: boolean; onPayClosed?: () => void } = {},
) {
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [paying, setPaying] = useState(initialPay);

  const save = (to: OrderStatus) =>
    startTransition(async () => {
      const result = await callAction(() => changeOrderStatus([order.id], to));
      if (result.ok) toast.success(`Status menjadi ${STATUS_LABELS[to]}`);
      else toast.error(result.error);
      setAsking(false);
    });
  const change = (to: OrderStatus) => {
    if (statusEffects([order], to).unpaid.length > 0) setAsking(true);
    else save(to);
  };

  const dialog = (
    <>
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cucian ini belum lunas</DialogTitle>
            <DialogDescription>
              {order.customerName} masih punya tagihan{" "}
              {formatRupiah(order.remaining)}. Terima pembayarannya sebelum
              cucian diserahkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => save("picked_up")}
            >
              {pending ? "Memproses…" : "Tetap serahkan"}
            </Button>
            <Button
              autoFocus
              disabled={pending}
              onClick={() => {
                setAsking(false);
                setPaying(true);
              }}
            >
              Terima pembayaran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PaymentDialog
        order={order}
        open={paying}
        onClose={() => {
          setPaying(false);
          onPayClosed?.();
        }}
        onPickUp={() => change("picked_up")}
      />
    </>
  );
  return { pending, change, pay: () => setPaying(true), dialog };
}

/** Koreksi status dan pembatalan, khusus owner (§7.3). */
export function OwnerActions({ order }: { order: OrderTarget }) {
  const { id, code, status, paid } = order;
  const { pending, change, dialog } = useOrderSteps(order);
  const [target, setTarget] = useState<OrderStatus | "">("");
  const [cancelling, setCancelling] = useState(false);
  return (
    <>
      <div className="flex gap-2">
        <NativeSelect
          aria-label="Ubah status ke"
          value={target}
          onChange={(e) => setTarget(e.target.value as OrderStatus)}
        >
          <NativeSelectOption value="">Pilih status</NativeSelectOption>
          {STATUS_FLOW.filter((s) => s !== status).map((s) => (
            <NativeSelectOption key={s} value={s}>
              {STATUS_LABELS[s]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <Button
          variant="outline"
          disabled={!target || pending}
          onClick={() => {
            if (target) change(target);
            setTarget("");
          }}
        >
          Ubah status
        </Button>
      </div>
      {target && statusEffects([order], target).messages > 0 && (
        <p className="text-muted-foreground text-sm">
          {doneNotice(order.waDown)}.
        </p>
      )}
      {dialog}
      <Button
        variant="outline"
        className="text-destructive"
        onClick={() => setCancelling(true)}
      >
        Batalkan order
      </Button>
      <Dialog open={cancelling} onOpenChange={setCancelling}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan {code}?</DialogTitle>
            <DialogDescription>
              {paid > 0
                ? `Order ini sudah dibayar ${formatRupiah(paid)}. Hapus dulu pembayarannya, lalu batalkan ordernya.`
                : "Order yang dibatalkan tidak bisa diaktifkan lagi."}
            </DialogDescription>
          </DialogHeader>
          {paid > 0 ? (
            <Button
              onClick={() => {
                setCancelling(false);
                document
                  .getElementById("pembayaran")
                  ?.scrollIntoView({ block: "center" });
              }}
            >
              Lihat pembayaran
            </Button>
          ) : (
            <CancelForm id={id} onDone={() => setCancelling(false)} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function CancelForm({ id, onDone }: { id: string; onDone: () => void }) {
  const form = useForm<CancelInput>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => cancelOrder(id, values),
        () => {
          toast.success("Order dibatalkan");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <TextareaField
          form={form}
          name="reason"
          label="Alasan pembatalan"
          rows={2}
        />
        <SubmitButton form={form} variant="destructive">
          Batalkan order
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
