"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import {
  callAction,
  MoneyField,
  SelectField,
  SubmitButton,
  submitTo,
  TextareaField,
  TextField,
} from "@/components/app/form";
import { SaveBar } from "@/components/app/settings-forms";
import { useUnsaved } from "@/components/app/unsaved";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { NativeSelectOption } from "@/components/ui/native-select";
import type { SubscriptionStatus } from "@/generated/prisma/enums";
import { formatDate } from "@/lib/format";
import {
  type ActionResult,
  type ExtendInput,
  extendSchema,
  type PlanInput,
  planSchema,
  type RejectPaymentInput,
  rejectPaymentSchema,
  type SuspendInput,
  suspendSchema,
} from "@/lib/schemas";
import {
  extendedEnd,
  PLAN_FEATURES,
  type PlanChanges,
  planChanges,
  type PlanFeature,
  SUBSCRIPTION_LABELS,
} from "@/lib/subscription";
import {
  activateLaundry,
  approvePayment,
  extendSubscription,
  rejectPayment,
  suspendLaundry,
  updatePlan,
} from "@/server/actions/admin";
import { StateChange, type StateSide } from "./state-change";

function ActionDialog({
  variant = "dialog",
  title,
  description,
  trigger,
  children,
}: {
  /** `sheet` untuk yang berisi form; isinya dibungkus DialogBody dan DialogFooter. */
  variant?: "dialog" | "sheet";
  title: string;
  description?: string;
  trigger: (open: () => void) => ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {trigger(() => setOpen(true))}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          variant={variant}
          {...(!description && { "aria-describedby": undefined })}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && (
              <DialogDescription>{description}</DialogDescription>
            )}
          </DialogHeader>
          {children(() => setOpen(false))}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ConfirmButtons({
  label,
  success,
  action,
  onClose,
}: {
  label: string;
  success: string;
  action: () => Promise<ActionResult>;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <DialogFooter>
      <Button variant="outline" autoFocus onClick={onClose}>
        Batal
      </Button>
      <Button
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
    </DialogFooter>
  );
}

const FORM = "flex min-h-0 flex-1 flex-col";

export function ReviewButtons({
  id,
  laundry,
  amount,
  proof,
  account,
  from,
  to,
}: {
  id: string;
  laundry: string;
  amount: string;
  /** Alamat gambar bukti. */
  proof: string;
  /** Rekening LaundryKu, mis. "BCA atas nama Budi"; kosong jika belum diisi. */
  account: string;
  from: StateSide;
  to: StateSide;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ActionDialog
        variant="sheet"
        title={`Terima ${amount} dari ${laundry}?`}
        description={`Pastikan uangnya sudah masuk ke rekening${account && ` ${account}`}. Gambar bukti saja bisa dipalsukan.`}
        trigger={(open) => <Button onClick={open}>Terima</Button>}
      >
        {(close) => (
          <>
            <DialogBody className="space-y-4">
              <StateChange from={from} to={to} />
              <a
                href={proof}
                target="_blank"
                className="bg-secondary focus-visible:ring-ring/50 block h-[min(40dvh,20rem)] overflow-hidden rounded-lg border outline-none focus-visible:ring-[3px]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- butuh sesi admin */}
                <img
                  src={proof}
                  alt={`Bukti bayar ${laundry}, buka ukuran penuh`}
                  className="size-full object-contain"
                />
              </a>
            </DialogBody>
            <ConfirmButtons
              label="Uang sudah masuk, terima"
              success={`${laundry} aktif sampai ${to.date}`}
              action={() => approvePayment(id)}
              onClose={close}
            />
          </>
        )}
      </ActionDialog>
      <ActionDialog
        variant="sheet"
        title={`Tolak bukti ${laundry}?`}
        description="Alasannya dikirim lewat email ke pemilik, dan pemilik bisa mengirim ulang."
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
      className={FORM}
      onSubmit={submitTo(
        form,
        (values) => rejectPayment(id, values),
        () => {
          toast.success("Bukti bayar ditolak");
          onDone();
        },
      )}
    >
      <DialogBody>
        <TextareaField
          form={form}
          name="note"
          label="Alasan"
          rows={3}
          placeholder="Contoh: jumlah transfer kurang Rp10.000"
        />
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form} variant="destructive">
          Tolak bukti
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

type Plan = { id: string; name: string };
type Current = {
  status: SubscriptionStatus;
  endsAt: Date;
  planId: string;
  planName: string;
  /** Pernah membayar langganan. */
  paid: boolean;
};

export function LaundryActions({
  id,
  name,
  isActive,
  current,
  plans,
}: {
  id: string;
  name: string;
  isActive: boolean;
  current: Current | null;
  plans: Plan[];
}) {
  return (
    <>
      {current && (
        <ActionDialog
          variant="sheet"
          title="Tambah masa aktif"
          description="Tanpa bukti bayar. Dihitung dari tanggal berakhir, atau dari hari ini jika sudah lewat."
          trigger={(open) => (
            <Button variant="outline" onClick={open}>
              Tambah masa aktif
            </Button>
          )}
        >
          {(close) => <ExtendForm {...{ id, current, plans }} onDone={close} />}
        </ActionDialog>
      )}
      {isActive ? (
        <ActionDialog
          variant="sheet"
          title={`Nonaktifkan ${name}?`}
          description="Pemilik dan kasir tidak bisa membuka aplikasi, dan pesan WhatsApp berhenti. Datanya tidak dihapus."
          trigger={(open) => (
            <Button
              variant="outline"
              className="text-destructive"
              onClick={open}
            >
              Nonaktifkan
            </Button>
          )}
        >
          {(close) => <SuspendForm id={id} onDone={close} />}
        </ActionDialog>
      ) : (
        <ActionDialog
          title={`Aktifkan ${name}?`}
          description="Pemilik dan kasir bisa membuka aplikasi lagi, dan pemilik diberi tahu lewat email."
          trigger={(open) => <Button onClick={open}>Aktifkan lagi</Button>}
        >
          {(close) => (
            <ConfirmButtons
              label="Aktifkan"
              success="Laundry diaktifkan"
              action={() => activateLaundry(id)}
              onClose={close}
            />
          )}
        </ActionDialog>
      )}
    </>
  );
}

function SuspendForm({ id, onDone }: { id: string; onDone: () => void }) {
  const form = useForm<SuspendInput>({
    resolver: zodResolver(suspendSchema),
    defaultValues: { note: "" },
  });
  return (
    <form
      noValidate
      className={FORM}
      onSubmit={submitTo(
        form,
        (values) => suspendLaundry(id, values),
        () => {
          toast.success("Laundry dinonaktifkan");
          onDone();
        },
      )}
    >
      <DialogBody>
        <TextareaField
          form={form}
          name="note"
          label="Alasan"
          rows={3}
          description="Dikirim ke email pemilik dan tersimpan di riwayat."
          placeholder="Contoh: diminta pemilik karena usahanya tutup"
        />
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form} variant="destructive">
          Nonaktifkan
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

function ExtendForm({
  id,
  current,
  plans,
  onDone,
}: {
  id: string;
  current: Current;
  plans: Plan[];
  onDone: () => void;
}) {
  // Mengikuti keadaan sekarang: masa coba tidak berubah menjadi langganan tanpa sengaja.
  const subscribed =
    current.status === "active" || (current.status !== "trial" && current.paid);
  const form = useForm<ExtendInput>({
    resolver: zodResolver(extendSchema),
    defaultValues: {
      kind: subscribed ? "active" : "trial",
      planId: current.planId,
      days: "30",
      note: "",
    },
  });
  const [kind, planId, days] = useWatch({
    control: form.control,
    name: ["kind", "planId", "days"],
  });
  const valid = extendSchema.shape.days.safeParse(days).success;
  const warning =
    kind === "active" && !subscribed
      ? "Laundry ini belum pernah membayar. Dengan pilihan ini ia menjadi pelanggan tanpa bukti bayar."
      : kind === "trial" && subscribed
        ? "Langganan berbayar ini berubah menjadi masa coba."
        : null;
  return (
    <form
      noValidate
      className={FORM}
      onSubmit={submitTo(
        form,
        (values) => extendSubscription(id, values),
        () => {
          toast.success("Masa aktif ditambah");
          onDone();
        },
      )}
    >
      <DialogBody>
        <FieldGroup>
          <SelectField form={form} name="kind" label="Jenis">
            <NativeSelectOption value="trial">
              Masa coba (semua fitur Pro)
            </NativeSelectOption>
            <NativeSelectOption value="active">Langganan</NativeSelectOption>
          </SelectField>
          {kind === "active" && (
            <SelectField form={form} name="planId" label="Paket">
              {plans.map((p) => (
                <NativeSelectOption key={p.id} value={p.id}>
                  {p.name}
                </NativeSelectOption>
              ))}
            </SelectField>
          )}
          <TextField
            form={form}
            name="days"
            label="Tambahan"
            inputMode="numeric"
            suffix="hari"
          />
          <TextareaField
            form={form}
            name="note"
            label="Alasan"
            rows={2}
            placeholder="Contoh: laundry percontohan"
          />
          <StateChange
            from={{
              label:
                current.status === "active"
                  ? current.planName
                  : SUBSCRIPTION_LABELS[current.status],
              date: formatDate(current.endsAt),
            }}
            to={{
              label:
                kind === "trial"
                  ? "Masa coba"
                  : (plans.find((p) => p.id === planId)?.name ?? "Langganan"),
              date: valid
                ? formatDate(extendedEnd(current, Number(days)))
                : undefined,
            }}
          />
          {warning && (
            <p
              role="status"
              className="bg-payment-partial-soft text-payment-partial rounded-lg p-3 text-sm font-semibold"
            >
              {warning}
            </p>
          )}
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Tambah masa aktif</SubmitButton>
      </DialogFooter>
    </form>
  );
}

/** Penurunan harga sebesar ini hampir selalu salah ketik satu angka nol. */
const BIG_DROP = 0.5;

export function PlanForm({
  id,
  name,
  plan,
}: {
  id: string;
  name: string;
  plan: PlanInput;
}) {
  const form = useForm<PlanInput>({
    resolver: zodResolver(planSchema),
    defaultValues: plan,
  });
  useUnsaved(form.formState.isDirty);
  const [confirming, setConfirming] = useState<{
    values: PlanInput;
    changes: PlanChanges;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (values: PlanInput) =>
    startTransition(async () => {
      const result = await callAction(() => updatePlan(id, values));
      setConfirming(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      form.reset(values);
      toast.success(`Paket ${name} tersimpan`);
    });

  const cut =
    confirming &&
    Number(confirming.values.priceMonthly) <
      Number(plan.priceMonthly) * BIG_DROP;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => {
        const changes = planChanges(plan, values);
        if (Object.keys(changes).length > 0) setConfirming({ values, changes });
        else form.reset(values);
      })}
    >
      <FieldGroup>
        <MoneyField
          form={form}
          id={`price-${id}`}
          name="priceMonthly"
          label="Harga per bulan"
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
                className="accent-primary size-5 shrink-0"
                {...form.register(`features.${key as PlanFeature}`)}
              />
              {label}
            </label>
          ))}
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="accent-primary size-5 shrink-0"
              {...form.register("isActive")}
            />
            Bisa dipilih pemilik laundry
          </label>
        </div>
        <SaveBar form={form} />
      </FieldGroup>
      <Dialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
      >
        {confirming && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Ubah paket {name}?</DialogTitle>
              <DialogDescription>
                Langsung berlaku dan tampil di halaman depan. Bukti bayar yang
                sudah dikirim tetap memakai harga lama.
              </DialogDescription>
            </DialogHeader>
            <ChangeList changes={confirming.changes} />
            {cut && (
              <p
                role="status"
                className="bg-payment-partial-soft text-payment-partial rounded-lg p-3 text-sm font-semibold"
              >
                Harganya turun lebih dari separuh. Pastikan jumlah angka nolnya
                benar.
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setConfirming(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={pending}
                onClick={() => save(confirming.values)}
              >
                {pending ? "Memproses…" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </form>
  );
}

function ChangeList({ changes }: { changes: PlanChanges }) {
  return (
    <dl className="divide-y rounded-lg border tabular-nums">
      {Object.entries(changes).map(([label, { from, to }]) => (
        <div key={label} className="p-3">
          <dt className="text-muted-foreground text-sm">{label}</dt>
          <dd>
            {from} menjadi <span className="font-semibold">{to}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
