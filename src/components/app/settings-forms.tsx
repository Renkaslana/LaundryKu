"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { NativeSelectOption } from "@/components/ui/native-select";
import { formatPhone } from "@/lib/phone";
import {
  type BankInput,
  bankSchema,
  type ProfileInput,
  profileSchema,
  type ReceiptInput,
  receiptSchema,
} from "@/lib/schemas";
import {
  updateBank,
  updateImage,
  updateProfile,
  updateReceipt,
} from "@/server/actions/settings";
import {
  callAction,
  SelectField,
  SubmitButton,
  submitTo,
  TextareaField,
  TextField,
} from "./form";

type FormProps<T> = {
  values: T;
  submitLabel?: string;
  onSaved?: () => void;
};

const notifySaved = () => toast.success("Tersimpan");

export function ProfileForm({
  values,
  submitLabel = "Simpan profil",
  onSaved = notifySaved,
}: FormProps<ProfileInput>) {
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { ...values, phone: formatPhone(values.phone) },
  });
  return (
    <form noValidate onSubmit={submitTo(form, updateProfile, onSaved)}>
      <FieldGroup>
        <TextField form={form} name="name" label="Nama laundry" />
        <TextField
          form={form}
          name="phone"
          label="Nomor WhatsApp laundry"
          type="tel"
        />
        <TextareaField form={form} name="address" label="Alamat" rows={2} />
        <TextField
          form={form}
          name="openingHours"
          label="Jam operasional"
          placeholder="Senin–Sabtu, 08.00–20.00"
        />
        <SubmitButton form={form} className="sm:self-start">
          {submitLabel}
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

export function BankForm({
  values,
  submitLabel = "Simpan rekening",
  onSaved = notifySaved,
}: FormProps<BankInput>) {
  const form = useForm<BankInput>({
    resolver: zodResolver(bankSchema),
    defaultValues: values,
  });
  return (
    <form noValidate onSubmit={submitTo(form, updateBank, onSaved)}>
      <FieldGroup>
        <TextField
          form={form}
          name="bankName"
          label="Bank atau e-wallet"
          placeholder="BCA"
        />
        <TextField
          form={form}
          name="bankAccountNumber"
          label="Nomor rekening"
          inputMode="numeric"
        />
        <TextField
          form={form}
          name="bankAccountName"
          label="Atas nama"
          autoComplete="off"
        />
        <SubmitButton form={form} className="sm:self-start">
          {submitLabel}
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

export function ReceiptForm({ values }: FormProps<ReceiptInput>) {
  const form = useForm<ReceiptInput>({
    resolver: zodResolver(receiptSchema),
    defaultValues: values,
  });
  const prefix =
    useWatch({ control: form.control, name: "invoicePrefix" })
      .trim()
      .toUpperCase() || "LD";
  return (
    <form noValidate onSubmit={submitTo(form, updateReceipt, notifySaved)}>
      <FieldGroup>
        <TextField
          form={form}
          name="invoicePrefix"
          label="Awalan kode nota"
          description={`Contoh kode: ${prefix}-2701-0001`}
          maxLength={10}
        />
        <SelectField form={form} name="weightRounding" label="Pembulatan berat">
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
        <SubmitButton form={form} className="sm:self-start">
          Simpan pengaturan nota
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

export function ImageUpload({
  kind,
  label,
  imageKey,
}: {
  kind: "logo" | "qris";
  label: string;
  imageKey: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  function save(file: File | null) {
    startTransition(async () => {
      const data = new FormData();
      data.set("kind", kind);
      if (file) data.set("file", file);
      const result = await callAction(() => updateImage(data));
      if (result.ok) {
        toast.success(file ? `${label} tersimpan` : `${label} dihapus`);
      } else toast.error(result.error);
    });
  }

  return (
    <div className="flex items-center gap-4">
      <div className="bg-secondary text-muted-foreground flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border text-center text-xs">
        {imageKey ? (
          // eslint-disable-next-line @next/next/no-img-element -- sudah dikompres saat upload
          <img
            src={`/api/files/${imageKey}`}
            alt={label}
            className="size-full object-contain"
          />
        ) : (
          "Belum ada"
        )}
      </div>
      <div className="min-w-0 space-y-2">
        <p className="font-medium">{label}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => input.current?.click()}
          >
            {pending ? "Memproses…" : imageKey ? "Ganti" : "Pilih gambar"}
          </Button>
          {imageKey && (
            <Button
              variant="ghost"
              disabled={pending}
              onClick={() => save(null)}
            >
              Hapus
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-sm">
          JPG, PNG, atau WebP, maksimal 2 MB
        </p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`Unggah ${label}`}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // file yang sama bisa dipilih lagi
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
              toast.error("Ukuran gambar maksimal 2 MB");
            } else save(file);
          }}
        />
      </div>
    </div>
  );
}
