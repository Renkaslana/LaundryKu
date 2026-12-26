"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useTransition } from "react";
import { type FieldValues, useForm, type UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { formatPhone } from "@/lib/phone";
import {
  type BankInput,
  bankSchema,
  type ProfileInput,
  profileSchema,
} from "@/lib/schemas";
import {
  updateBank,
  updateImage,
  updateProfile,
} from "@/server/actions/settings";
import {
  callAction,
  SubmitButton,
  submitTo,
  TextareaField,
  TextField,
} from "./form";
import { useUnsaved } from "./unsaved";

type FormProps<T> = {
  values: T;
  submitLabel?: string;
  onSaved?: () => void;
  /** Tombol simpan baru muncul saat ada perubahan. */
  saveBar?: boolean;
};

export const notifySaved = () => toast.success("Tersimpan");

/** Menempel di atas menu bawah HP atau dasar layar selama ada isian yang belum disimpan. */
export function SaveBar<T extends FieldValues>({
  form,
}: {
  form: UseFormReturn<T>;
}) {
  const { isDirty, isSubmitting } = form.formState;
  if (!isDirty) return null;
  return (
    <div className="bg-card shadow-pop sticky bottom-20 z-20 flex flex-wrap items-center gap-2 rounded-lg border p-3 md:bottom-4">
      <p role="status" className="mr-auto text-sm font-semibold max-sm:w-full">
        Ada perubahan yang belum disimpan
      </p>
      <Button
        type="button"
        variant="outline"
        className="max-sm:flex-1"
        disabled={isSubmitting}
        onClick={() => form.reset()}
      >
        Batalkan
      </Button>
      <SubmitButton form={form} className="max-sm:flex-1">
        Simpan
      </SubmitButton>
    </div>
  );
}

export function ProfileForm({
  values,
  submitLabel = "Simpan",
  onSaved = notifySaved,
  saveBar,
}: FormProps<ProfileInput>) {
  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { ...values, phone: formatPhone(values.phone) },
  });
  useUnsaved(form.formState.isDirty);
  return (
    <form
      noValidate
      onSubmit={submitTo(form, updateProfile, () => {
        form.reset(form.getValues()); // yang tersimpan menjadi patokan baru
        onSaved();
      })}
    >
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
        {saveBar ? (
          <SaveBar form={form} />
        ) : (
          <SubmitButton form={form} className="sm:self-start">
            {submitLabel}
          </SubmitButton>
        )}
      </FieldGroup>
    </form>
  );
}

export function BankForm({
  values,
  submitLabel = "Simpan",
  onSaved = notifySaved,
  saveBar,
}: FormProps<BankInput>) {
  const form = useForm<BankInput>({
    resolver: zodResolver(bankSchema),
    defaultValues: values,
  });
  useUnsaved(form.formState.isDirty);
  return (
    <form
      noValidate
      onSubmit={submitTo(form, updateBank, () => {
        form.reset(form.getValues()); // yang tersimpan menjadi patokan baru
        onSaved();
      })}
    >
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
        {saveBar ? (
          <SaveBar form={form} />
        ) : (
          <SubmitButton form={form} className="sm:self-start">
            {submitLabel}
          </SubmitButton>
        )}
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
      <div className="bg-secondary text-muted-foreground flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border text-center text-sm">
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
        <p className="font-semibold">{label}</p>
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
