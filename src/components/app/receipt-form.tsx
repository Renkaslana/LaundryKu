"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FieldGroup } from "@/components/ui/field";
import { NativeSelectOption } from "@/components/ui/native-select";
import { formatDateTime, formatQty, formatRupiah } from "@/lib/format";
import { billableQty, fromHundredths, toHundredths } from "@/lib/order-calc";
import { PAYMENT_LABELS } from "@/lib/payment";
import { formatPhone } from "@/lib/phone";
import {
  type ProfileInput,
  type ReceiptInput,
  receiptSchema,
} from "@/lib/schemas";
import { updateReceipt } from "@/server/actions/settings";
import { SelectField, submitTo, TextareaField, TextField } from "./form";
import { ReceiptPaper } from "./receipt-paper";
import { Section } from "./section";
import { notifySaved, SaveBar } from "./settings-forms";
import { useUnsaved } from "./unsaved";

/** Timbangan contoh, dipilih supaya ketiga pembulatan hasilnya berbeda. */
const WEIGHT = "3,64";
const PRICE = 7000;

const weigh = (rounding: string) =>
  billableQty(
    toHundredths(WEIGHT),
    { unit: "kg", minQty: 0 },
    toHundredths(rounding),
  );

export function ReceiptForm({
  values,
  laundry,
  qr,
}: {
  values: ReceiptInput;
  laundry: ProfileInput;
  /** Gambar QR contoh. */
  qr: string;
}) {
  const form = useForm<ReceiptInput>({
    resolver: zodResolver(receiptSchema),
    defaultValues: values,
  });
  const draft = useWatch({ control: form.control }) as ReceiptInput;
  useUnsaved(form.formState.isDirty);

  const [now] = useState(() => new Date());
  const [year, month] = now
    .toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" })
    .split("-");
  const code = `${draft.invoicePrefix.trim().toUpperCase() || "LD"}-${year!.slice(2)}${month}-0001`;
  const qty = weigh(draft.weightRounding);
  const kilos = formatQty(fromHundredths(qty));
  const total = formatRupiah((qty * PRICE) / 100);

  return (
    <div className="grid items-start gap-3 md:gap-4 xl:grid-cols-[minmax(0,1fr)_auto]">
      <Section isPageTitle title="Nota">
        <form
          noValidate
          onSubmit={submitTo(form, updateReceipt, () => {
            form.reset(form.getValues()); // yang tersimpan menjadi patokan baru
            notifySaved();
          })}
        >
          <FieldGroup>
            <TextField
              form={form}
              name="invoicePrefix"
              label="Awalan kode nota"
              description={`Contoh kode: ${code}`}
              maxLength={10}
              autoComplete="off"
            />
            <SelectField
              form={form}
              name="weightRounding"
              label="Pembulatan berat"
              description={`Timbangan ${WEIGHT} kg ditagih ${kilos} kg.`}
            >
              <NativeSelectOption value="0.1">Per 0,1 kg</NativeSelectOption>
              <NativeSelectOption value="0.5">Per 0,5 kg</NativeSelectOption>
              <NativeSelectOption value="1">Per 1 kg</NativeSelectOption>
            </SelectField>
            <TextareaField
              form={form}
              name="receiptFooter"
              label="Catatan di bawah nota"
              rows={3}
              placeholder="Cucian lebih dari 30 hari bukan tanggung jawab kami."
            />
            <SaveBar form={form} />
          </FieldGroup>
        </form>
      </Section>
      <section
        aria-labelledby="contoh-nota"
        className="bg-secondary space-y-3 rounded-xl p-4 lg:p-5"
      >
        <div className="text-center">
          <h2 id="contoh-nota" className="font-bold">
            Contoh nota
          </h2>
          <p className="text-muted-foreground text-sm">Data pesanan karangan</p>
        </div>
        <ReceiptPaper
          qr={qr}
          receipt={{
            laundry: {
              name: laundry.name,
              address: laundry.address,
              phone: formatPhone(laundry.phone),
              footer: draft.receiptFooter,
            },
            code,
            info: [
              { label: "Pelanggan", value: "Contoh Pelanggan" },
              { label: "Masuk", value: formatDateTime(now) },
              {
                label: "Estimasi",
                value: formatDateTime(new Date(now.getTime() + 72 * 3_600_000)),
              },
            ],
            items: [
              {
                id: "1",
                name: "Cuci Kering Setrika",
                detail: `${kilos} kg x ${formatRupiah(PRICE)}`,
                subtotal: total,
              },
            ],
            totals: [{ label: "Total", value: total, strong: true }],
            paymentLabel: PAYMENT_LABELS.unpaid.toUpperCase(),
            notes: null,
          }}
        />
      </section>
    </div>
  );
}
