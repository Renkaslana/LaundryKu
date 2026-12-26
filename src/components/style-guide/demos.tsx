"use client";

import { AnimatePresence } from "motion/react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PaymentLabel } from "@/components/app/payment-badge";
import { StatusBadge } from "@/components/app/status-badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SlideUp } from "@/components/ui/motion";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { changeOrderStatus, getOrder, recordPayment } from "@/data/orders";
import { formatRupiah } from "@/lib/format";
import { nextStatuses, STATUS_ACTIONS } from "@/lib/order-status";
import type { OrderDetail, OrderStatus } from "@/types";

/** Tombolnya sungguhan: mengubah data mock di browser lewat src/data. */
export function OrderDemo({ initial }: { initial: OrderDetail }) {
  const [order, setOrder] = useState(initial);
  const [pending, startTransition] = useTransition();
  const remaining = order.total - order.paidAmount;

  function run(
    action: () => ReturnType<typeof changeOrderStatus>,
    message: string,
  ) {
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(message);
      setOrder((await getOrder(order.id))!);
    });
  }
  const move = (to: OrderStatus) =>
    run(() => changeOrderStatus([order.id], to), "Tersimpan");

  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <Avatar name={order.customer.name} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{order.customer.name}</p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {order.code}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={order.status} />
        <PaymentLabel status={order.paymentStatus} />
      </div>
      <p className="text-2xl font-bold tabular-nums">
        {formatRupiah(order.total)}
      </p>
      <div className="mt-auto flex flex-wrap gap-2">
        {nextStatuses(order.status).map((to, i) => (
          <Button
            key={to}
            variant={i === 0 ? "default" : "outline"}
            disabled={pending}
            onClick={() => move(to)}
          >
            {STATUS_ACTIONS[to]}
          </Button>
        ))}
        <AnimatePresence initial={false}>
          {remaining > 0 && (
            <SlideUp key="bayar">
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  run(
                    () =>
                      recordPayment(order.id, {
                        amount: String(remaining),
                        method: "cash",
                        cashReceived: "",
                      }),
                    "Pembayaran tercatat",
                  )
                }
              >
                Bayar tunai
              </Button>
            </SlideUp>
          )}
        </AnimatePresence>
      </div>
    </Card>
  );
}

export function FormDemo() {
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        toast.success("Tersimpan");
      }}
    >
      <Field>
        <FieldLabel htmlFor="sg-name">Nama pelanggan</FieldLabel>
        <Input id="sg-name" placeholder="Rina Marlina" />
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="sg-phone">Nomor WhatsApp</FieldLabel>
        <Input
          id="sg-phone"
          type="tel"
          defaultValue="0812"
          aria-invalid
          aria-describedby="sg-phone-error"
        />
        <FieldError id="sg-phone-error">
          Nomor WhatsApp tidak valid, contoh: 0812 3456 7890
        </FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor="sg-service">Layanan</FieldLabel>
        <NativeSelect id="sg-service">
          <NativeSelectOption>Cuci Kering Setrika</NativeSelectOption>
          <NativeSelectOption>Bed Cover</NativeSelectOption>
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="sg-qty">Berat (kg)</FieldLabel>
        <Input id="sg-qty" inputMode="decimal" placeholder="3,5" />
      </Field>
      <Field className="sm:col-span-2">
        <FieldLabel htmlFor="sg-notes">Catatan</FieldLabel>
        <Textarea id="sg-notes" placeholder="Luntur, pisahkan" />
      </Field>
      <Field orientation="horizontal" className="min-h-11">
        <Checkbox id="sg-check" defaultChecked />
        <FieldLabel htmlFor="sg-check">Kirim nota lewat WhatsApp</FieldLabel>
      </Field>
      <Field orientation="horizontal" className="min-h-11">
        <Switch id="sg-switch" defaultChecked />
        <FieldLabel htmlFor="sg-switch">Layanan aktif</FieldLabel>
      </Field>
      <div>
        <Button type="submit">Simpan</Button>
      </div>
    </form>
  );
}
