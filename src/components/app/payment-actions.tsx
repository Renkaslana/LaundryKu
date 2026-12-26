"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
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
import type { PaymentMethod } from "@/generated/prisma/enums";
import { formatRupiah } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";
import { type PaymentInput, paymentSchema } from "@/lib/schemas";
import { deletePayment, recordPayment } from "@/server/actions/payments";
import { callAction, SubmitButton, submitTo, TextField } from "./form";

export function PaymentButton({
  orderId,
  remaining,
  initialOpen,
}: {
  orderId: string;
  /** Rupiah bulat. */
  remaining: number;
  /** Dialog langsung terbuka setelah order baru disimpan (§7.2). */
  initialOpen: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(initialOpen);

  function close() {
    setOpen(false);
    // Buang ?bayar=1 supaya dialog tidak terbuka lagi saat halaman dimuat ulang.
    if (initialOpen) router.replace(pathname, { scroll: false });
  }

  return (
    <>
      <Button size="lg" onClick={() => setOpen(true)}>
        Catat pembayaran
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Catat pembayaran</DialogTitle>
            <DialogDescription>
              Sisa tagihan {formatRupiah(remaining)}
            </DialogDescription>
          </DialogHeader>
          <PaymentForm orderId={orderId} remaining={remaining} onDone={close} />
          {initialOpen && (
            <Button variant="ghost" onClick={close}>
              Bayar nanti
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** "50.000" -> 50000, 0 jika belum berupa angka. */
const toNumber = (value: string) => Number(value.replaceAll(".", "")) || 0;

function PaymentForm({
  orderId,
  remaining,
  onDone,
}: {
  orderId: string;
  remaining: number;
  onDone: () => void;
}) {
  const form = useForm<PaymentInput>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: remaining.toLocaleString("id-ID"),
      method: "cash",
      cashReceived: "",
    },
  });
  const [method, amount, cashReceived] = useWatch({
    control: form.control,
    name: ["method", "amount", "cashReceived"],
  });
  const paying = toNumber(amount);
  const change = cashReceived ? toNumber(cashReceived) - paying : 0;

  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => recordPayment(orderId, values),
        () => {
          toast.success(
            method === "cash" && change > 0
              ? `Pembayaran tersimpan. Kembalian ${formatRupiah(change)}`
              : "Pembayaran tersimpan",
          );
          onDone();
        },
      )}
    >
      <FieldGroup>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Cara bayar</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(METHOD_LABELS) as PaymentMethod[]).map((value) => (
              <label
                key={value}
                className="has-checked:border-primary has-checked:bg-tone-blue-soft has-checked:text-tone-blue-ink has-focus-visible:ring-ring/50 hover:bg-secondary flex h-12 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium has-focus-visible:ring-[3px]"
              >
                <input
                  type="radio"
                  value={value}
                  className="sr-only"
                  {...form.register("method")}
                />
                {METHOD_LABELS[value]}
              </label>
            ))}
          </div>
        </fieldset>
        <TextField
          form={form}
          name="amount"
          label="Jumlah bayar"
          inputMode="numeric"
          autoComplete="off"
          description={
            paying > 0 && paying < remaining
              ? `Dicatat sebagai DP, sisa ${formatRupiah(remaining - paying)}`
              : "Kurangi jika pelanggan membayar DP"
          }
        />
        {method === "cash" && (
          <TextField
            form={form}
            name="cashReceived"
            label="Uang diterima"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Kosongkan jika uang pas"
            description={
              change > 0 && (
                <span
                  aria-live="polite"
                  className="text-foreground text-lg font-bold tabular-nums"
                >
                  Kembalian {formatRupiah(change)}
                </span>
              )
            }
          />
        )}
        <SubmitButton form={form} size="lg">
          Simpan pembayaran
        </SubmitButton>
      </FieldGroup>
    </form>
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
