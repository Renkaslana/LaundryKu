"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import type { OrderStatus } from "@/generated/prisma/enums";
import {
  nextStatuses,
  STATUS_ACTIONS,
  STATUS_FLOW,
  STATUS_LABELS,
} from "@/lib/order-status";
import { type CancelInput, cancelSchema } from "@/lib/schemas";
import { cancelOrder, changeOrderStatus } from "@/server/actions/orders";
import { callAction, SubmitButton, submitTo, TextareaField } from "./form";

/** Tombol maju ke status berikutnya. */
export function StatusActions({
  id,
  status,
}: {
  id: string;
  status: OrderStatus;
}) {
  const [pending, change] = useChangeStatus(id);
  const next = nextStatuses(status);
  if (next.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {next.map((to, i) => (
        <Button
          key={to}
          size="lg"
          variant={i === 0 ? "default" : "outline"}
          disabled={pending}
          onClick={() => change(to)}
        >
          {STATUS_ACTIONS[to]}
        </Button>
      ))}
    </div>
  );
}

function useChangeStatus(id: string) {
  const [pending, startTransition] = useTransition();
  const change = (to: OrderStatus) =>
    startTransition(async () => {
      const result = await callAction(() => changeOrderStatus([id], to));
      if (result.ok) toast.success(`Status menjadi ${STATUS_LABELS[to]}`);
      else toast.error(result.error);
    });
  return [pending, change] as const;
}

/** Koreksi status dan pembatalan, khusus owner (§7.3). */
export function OwnerActions({
  id,
  code,
  status,
}: {
  id: string;
  code: string;
  status: OrderStatus;
}) {
  const [pending, change] = useChangeStatus(id);
  const [target, setTarget] = useState<OrderStatus | "">("");
  const [cancelling, setCancelling] = useState(false);
  if (status === "cancelled") return null;
  return (
    <section className="bg-card shadow-card space-y-4 rounded-xl border p-4 sm:p-6">
      <h2 className="font-semibold">Koreksi (khusus pemilik)</h2>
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
      <Button
        variant="outline"
        className="text-destructive w-full sm:w-auto"
        onClick={() => setCancelling(true)}
      >
        Batalkan order
      </Button>
      <Dialog open={cancelling} onOpenChange={setCancelling}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan {code}?</DialogTitle>
            <DialogDescription>
              Order yang dibatalkan tidak bisa diaktifkan lagi.
            </DialogDescription>
          </DialogHeader>
          <CancelForm id={id} onDone={() => setCancelling(false)} />
        </DialogContent>
      </Dialog>
    </section>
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
