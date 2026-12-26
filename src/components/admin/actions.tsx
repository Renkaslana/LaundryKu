"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  callAction,
  SelectField,
  SubmitButton,
  submitTo,
  TextareaField,
  TextField,
} from "@/components/app/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { NativeSelectOption } from "@/components/ui/native-select";
import {
  type ActionResult,
  type ExtendInput,
  extendSchema,
  type PlanInput,
  planSchema,
  type RejectPaymentInput,
  rejectPaymentSchema,
} from "@/lib/schemas";
import { PLAN_FEATURES, type PlanFeature } from "@/lib/subscription";
import {
  approvePayment,
  extendSubscription,
  rejectPayment,
  setLaundryActive,
  updatePlan,
} from "@/server/actions/admin";

function ActionDialog({
  title,
  description,
  trigger,
  children,
}: {
  title: string;
  description: string;
  trigger: (open: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children(() => setOpen(false))}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ConfirmButtons({
  label,
  destructive,
  success,
  action,
  onClose,
}: {
  label: string;
  destructive?: boolean;
  success: string;
  action: () => Promise<ActionResult>;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
      <Button variant="outline" onClick={onClose}>
        Batal
      </Button>
      <Button
        variant={destructive ? "destructive" : "default"}
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await callAction(action);
            if (result.ok) toast.success(success);
            else toast.error(result.error);
            onClose();
          })
        }
      >
        {pending ? "Memproses…" : label}
      </Button>
    </div>
  );
}

export function ReviewButtons({
  id,
  summary,
}: {
  id: string;
  /** Mis. "Bersih Jaya, Pro 1 bulan, Rp100.000". */
  summary: string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionDialog
        title="Terima pembayaran?"
        description={`${summary}. Pastikan uangnya sudah masuk ke rekening. Masa aktif langsung diperpanjang.`}
        trigger={(open) => <Button onClick={open}>Terima</Button>}
      >
        {(close) => (
          <ConfirmButtons
            label="Terima"
            success="Langganan diperpanjang"
            action={() => approvePayment(id)}
            onClose={close}
          />
        )}
      </ActionDialog>
      <ActionDialog
        title="Tolak bukti bayar?"
        description={`${summary}. Alasannya dikirim ke pemilik laundry.`}
        trigger={(open) => (
          <Button variant="outline" onClick={open}>
            Tolak
          </Button>
        )}
      >
        {(close) => <RejectForm id={id} onDone={close} />}
      </ActionDialog>
    </div>
  );
}

function RejectForm({ id, onDone }: { id: string; onDone: () => void }) {
  const form = useForm<RejectPaymentInput>({
    resolver: zodResolver(rejectPaymentSchema),
    defaultValues: { note: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => rejectPayment(id, values),
        () => {
          toast.success("Bukti bayar ditolak");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <TextareaField
          form={form}
          name="note"
          label="Alasan"
          rows={3}
          placeholder="Contoh: jumlah transfer kurang Rp10.000"
        />
        <SubmitButton form={form} variant="destructive">
          Tolak bukti
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

type Plan = { id: string; name: string };

export function LaundryActions({
  id,
  name,
  isActive,
  planId,
  plans,
}: {
  id: string;
  name: string;
  isActive: boolean;
  planId: string;
  plans: Plan[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionDialog
        title="Tambah masa aktif"
        description="Dihitung dari tanggal berakhir, atau dari hari ini jika sudah habis. Tercatat di riwayat."
        trigger={(open) => <Button onClick={open}>Tambah masa aktif</Button>}
      >
        {(close) => <ExtendForm {...{ id, planId, plans }} onDone={close} />}
      </ActionDialog>
      <ActionDialog
        title={isActive ? `Nonaktifkan ${name}?` : `Aktifkan ${name}?`}
        description={
          isActive
            ? "Pemilik dan kasir tidak bisa membuka aplikasi, dan pesan WhatsApp berhenti. Datanya tidak dihapus."
            : "Pemilik dan kasir bisa membuka aplikasi lagi."
        }
        trigger={(open) => (
          <Button
            variant="outline"
            className={isActive ? "text-destructive" : undefined}
            onClick={open}
          >
            {isActive ? "Nonaktifkan" : "Aktifkan lagi"}
          </Button>
        )}
      >
        {(close) => (
          <ConfirmButtons
            label={isActive ? "Nonaktifkan" : "Aktifkan"}
            destructive={isActive}
            success={isActive ? "Laundry dinonaktifkan" : "Laundry diaktifkan"}
            action={() => setLaundryActive(id, !isActive)}
            onClose={close}
          />
        )}
      </ActionDialog>
    </div>
  );
}

function ExtendForm({
  id,
  planId,
  plans,
  onDone,
}: {
  id: string;
  planId: string;
  plans: Plan[];
  onDone: () => void;
}) {
  const form = useForm<ExtendInput>({
    resolver: zodResolver(extendSchema),
    defaultValues: { kind: "active", planId, days: "30", note: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => extendSubscription(id, values),
        () => {
          toast.success("Masa aktif ditambah");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <SelectField form={form} name="kind" label="Jenis">
          <NativeSelectOption value="active">Langganan</NativeSelectOption>
          <NativeSelectOption value="trial">
            Masa coba (semua fitur Pro)
          </NativeSelectOption>
        </SelectField>
        <SelectField form={form} name="planId" label="Paket">
          {plans.map((p) => (
            <NativeSelectOption key={p.id} value={p.id}>
              {p.name}
            </NativeSelectOption>
          ))}
        </SelectField>
        <TextField
          form={form}
          name="days"
          label="Jumlah hari"
          inputMode="numeric"
          suffix="hari"
        />
        <TextareaField form={form} name="note" label="Alasan" rows={2} />
        <SubmitButton form={form}>Tambah</SubmitButton>
      </FieldGroup>
    </form>
  );
}

export function PlanForm({ id, plan }: { id: string; plan: PlanInput }) {
  const form = useForm<PlanInput>({
    resolver: zodResolver(planSchema),
    defaultValues: plan,
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => updatePlan(id, values),
        () => {
          toast.success("Paket tersimpan");
        },
      )}
    >
      <FieldGroup>
        <TextField
          form={form}
          id={`price-${id}`}
          name="priceMonthly"
          label="Harga per bulan (Rp)"
          inputMode="numeric"
        />
        <TextField
          form={form}
          id={`cashiers-${id}`}
          name="maxCashiers"
          label="Batas kasir aktif"
          inputMode="numeric"
          description="Kosongkan jika tidak terbatas"
        />
        <div>
          {Object.entries(PLAN_FEATURES).map(([key, label]) => (
            <label key={key} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="accent-primary size-4 shrink-0"
                {...form.register(`features.${key as PlanFeature}`)}
              />
              {label}
            </label>
          ))}
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="accent-primary size-4 shrink-0"
              {...form.register("isActive")}
            />
            Bisa dipilih pemilik laundry
          </label>
        </div>
        <SubmitButton form={form} variant="outline">
          Simpan
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}
