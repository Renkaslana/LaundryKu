"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MessageCircle, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { MoneyInput } from "@/components/ui/money-input";
import { Segmented } from "@/components/ui/segmented";
import type { OrderStatus, PaymentMethod } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { cashOptions, METHOD_LABELS } from "@/lib/payment";
import { type PaymentInput, paymentSchema } from "@/lib/schemas";
import { deletePayment, recordPayment } from "@/server/actions/payments";
import { callAction, SubmitButton, submitTo } from "./form";
import { SendReceiptButton } from "./notification-list";

type PayTarget = {
  id: string;
  status: OrderStatus;
  /** Rupiah bulat. */
  remaining: number;
  canSend: boolean;
  chat: { url: string; filled: boolean };
};

type Saved = { change: number; left: number };

export function PaymentDialog({
  order,
  open,
  onClose,
  onPickUp,
}: {
  order: PayTarget;
  open: boolean;
  onClose: () => void;
  onPickUp: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent variant="sheet" className="sm:w-[27.5rem]">
        <PaymentSteps order={order} onClose={onClose} onPickUp={onPickUp} />
      </DialogContent>
    </Dialog>
  );
}

/** Dipasang ulang setiap dialog dibuka, jadi selalu mulai dari form. */
function PaymentSteps({
  order,
  onClose,
  onPickUp,
}: {
  order: PayTarget;
  onClose: () => void;
  onPickUp: () => void;
}) {
  const [saved, setSaved] = useState<Saved | null>(null);
  return saved ? (
    <PaymentSaved {...{ order, saved, onClose, onPickUp }} />
  ) : (
    <PaymentForm order={order} onSaved={setSaved} />
  );
}

function PaymentSaved({
  order,
  saved,
  onClose,
  onPickUp,
}: {
  order: PayTarget;
  saved: Saved;
  onClose: () => void;
  onPickUp: () => void;
}) {
  const receipt = useRef<HTMLAnchorElement>(null);
  useEffect(() => receipt.current?.focus(), []);
  const canHandOver = order.status === "done" && saved.left === 0;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Pembayaran tersimpan</DialogTitle>
        <DialogDescription>
          {saved.left > 0
            ? `Dicatat sebagai DP. Sisa tagihan ${formatRupiah(saved.left)}.`
            : "Tagihan sudah lunas."}
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {saved.change > 0 && <Change amount={saved.change} />}
        <Button asChild size="lg" className="w-full">
          <Link ref={receipt} href={`/app/orders/${order.id}/receipt`}>
            <Printer aria-hidden />
            Cetak nota
          </Link>
        </Button>
        <div className="grid grid-cols-2 gap-2 *:only:col-span-2">
          {order.canSend ? (
            <SendReceiptButton orderId={order.id} label="Kirim WhatsApp" />
          ) : (
            order.chat.filled && (
              <Button asChild variant="outline">
                <a href={order.chat.url} target="_blank" rel="noreferrer">
                  <MessageCircle aria-hidden />
                  Kirim nota
                </a>
              </Button>
            )
          )}
          {canHandOver ? (
            <Button
              variant="outline"
              onClick={() => {
                onClose();
                onPickUp();
              }}
            >
              Tandai diambil
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/app/orders/create">Order baru</Link>
            </Button>
          )}
        </div>
        <Button variant="ghost" className="w-full" onClick={onClose}>
          Tutup
        </Button>
      </DialogBody>
    </>
  );
}

const Change = ({ amount }: { amount: number }) => (
  <p
    aria-live="polite"
    className="bg-status-done-soft text-status-done flex items-baseline justify-between gap-4 rounded-md px-4 py-3 font-bold tabular-nums"
  >
    Kembalian <span className="text-xl">{formatRupiah(amount)}</span>
  </p>
);

const METHODS = (Object.keys(METHOD_LABELS) as PaymentMethod[]).map(
  (value) => ({ value, label: METHOD_LABELS[value] }),
);

function PaymentForm({
  order: { id, remaining },
  onSaved,
}: {
  order: PayTarget;
  onSaved: (saved: Saved) => void;
}) {
  const form = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: String(remaining),
      method: "cash",
      cashReceived: "",
    },
  });
  const [partly, setPartly] = useState(false);
  const [method, amount, cashReceived] = useWatch({
    control: form.control,
    name: ["method", "amount", "cashReceived"],
  });
  const set = (name: "amount" | "cashReceived", value: string) => {
    form.clearErrors();
    form.setValue(name, value);
  };
  const { errors } = form.formState;
  const paying = Number(amount) || 0;
  const change =
    method === "cash" && cashReceived ? Number(cashReceived) - paying : 0;

  return (
    <form
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(
        form,
        (values) => recordPayment(id, values),
        () =>
          onSaved({
            change: Math.max(0, change),
            left: Math.max(0, remaining - paying),
          }),
      )}
    >
      <DialogHeader>
        <DialogTitle>Terima pembayaran</DialogTitle>
        <DialogDescription asChild>
          <div>
            Tagihan
            <span className="text-foreground block text-3xl leading-tight font-bold tracking-tight tabular-nums">
              {formatRupiah(remaining)}
            </span>
          </div>
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        <Segmented
          label="Cara bayar"
          value={method}
          onValueChange={(value) => {
            form.clearErrors();
            form.setValue("method", value);
          }}
          options={METHODS}
        />
        {partly && (
          <Labelled
            id="amount"
            label="Jumlah yang dibayar"
            error={errors.amount?.message}
            hint={
              paying > 0 && paying < remaining
                ? `Dicatat sebagai DP, sisa ${formatRupiah(remaining - paying)}`
                : "Isi lebih kecil dari tagihan"
            }
          >
            <MoneyInput
              id="amount"
              autoFocus
              aria-invalid={Boolean(errors.amount)}
              aria-describedby="amount-hint"
              value={amount}
              onValueChange={(value) => set("amount", value)}
            />
          </Labelled>
        )}
        {method === "cash" && (
          <>
            <Labelled
              id="cashReceived"
              label="Uang diterima"
              error={errors.cashReceived?.message}
            >
              <MoneyInput
                id="cashReceived"
                placeholder="Uang pas"
                aria-invalid={Boolean(errors.cashReceived)}
                aria-describedby="cashReceived-hint"
                value={cashReceived}
                onValueChange={(value) => set("cashReceived", value)}
              />
            </Labelled>
            <div className="flex gap-2">
              {["", ...cashOptions(paying).map(String)].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={cashReceived === value}
                  className="border-button-border bg-card hover:bg-selected aria-pressed:border-primary aria-pressed:bg-selected aria-pressed:text-primary-strong focus-visible:ring-ring/50 h-11 flex-1 rounded-md border px-2 text-sm font-semibold tabular-nums transition-colors duration-100 outline-none focus-visible:ring-[3px]"
                  onClick={() => set("cashReceived", value)}
                >
                  {value ? formatRupiah(value) : "Uang pas"}
                </button>
              ))}
            </div>
            {change > 0 && <Change amount={change} />}
          </>
        )}
        <Button
          type="button"
          variant="ghost"
          className="text-primary-strong w-full"
          onClick={() => {
            form.clearErrors();
            form.setValue("amount", partly ? String(remaining) : "");
            setPartly(!partly);
          }}
        >
          {partly ? "Bayar semua" : "Bayar sebagian (DP)"}
        </Button>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form} size="lg" className="w-full">
          Simpan pembayaran
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

function Labelled({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      <div id={`${id}-hint`} className="empty:hidden">
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          hint && <FieldDescription>{hint}</FieldDescription>
        )}
      </div>
    </Field>
  );
}

/** Khusus owner. */
export function DeletePaymentButton({
  id,
  summary,
}: {
  id: string;
  /** Mis. "Tunai Rp24.500" */
  summary: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Hapus pembayaran ${summary}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 aria-hidden />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus pembayaran {summary}?</DialogTitle>
            <DialogDescription>
              Pakai jika salah catat atau uangnya dikembalikan. Sisa tagihan
              akan bertambah lagi.
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await callAction(() => deletePayment(id));
                if (!result.ok) {
                  toast.error(result.error);
                  return;
                }
                toast.success("Pembayaran dihapus");
                setOpen(false);
              })
            }
          >
            {pending ? "Memproses…" : "Hapus pembayaran"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
