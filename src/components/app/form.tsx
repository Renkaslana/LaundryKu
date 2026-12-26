"use client";

import type { ComponentProps, ReactNode } from "react";
import {
  type FieldPath,
  type FieldValues,
  type UseFormReturn,
  get,
  useController,
} from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/schemas";

type FieldProps<T extends FieldValues> = {
  form: UseFormReturn<T>;
  name: FieldPath<T>;
  label: string;
  description?: ReactNode;
};

function useField<T extends FieldValues>({ form, name }: FieldProps<T>) {
  const { message: error } = (get(form.formState.errors, name) ?? {}) as {
    message?: string;
  };
  return {
    error,
    control: {
      id: name,
      "aria-invalid": Boolean(error),
      "aria-describedby": `${name}-hint`,
      ...form.register(name),
    },
  };
}

function FieldShell({
  name,
  label,
  description,
  error,
  children,
}: {
  name: string;
  label: string;
  description?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      {children}
      <div id={`${name}-hint`} className="empty:hidden">
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          description && <FieldDescription>{description}</FieldDescription>
        )}
      </div>
    </Field>
  );
}

export function TextField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  suffix,
  id = name,
  ...props
}: FieldProps<T> &
  Omit<ComponentProps<"input">, "form" | "name"> & { suffix?: string }) {
  const field = useField({ form, name, label });
  const { error } = field;
  const control = { ...field.control, id, "aria-describedby": `${id}-hint` };
  return (
    <FieldShell {...{ name: id, label, description, error }}>
      {suffix ? (
        <div className="relative">
          <Input {...control} {...props} className="pr-16" />
          <span className="text-muted-foreground pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
            {suffix}
          </span>
        </div>
      ) : (
        <Input {...control} {...props} />
      )}
    </FieldShell>
  );
}

/** Rupiah dengan pemisah ribuan; nilainya angka polos. */
export function MoneyField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  id = name,
}: FieldProps<T> & { id?: string }) {
  const { field, fieldState } = useController({ control: form.control, name });
  const error = fieldState.error?.message;
  return (
    <FieldShell {...{ name: id, label, description, error }}>
      <MoneyInput
        id={id}
        name={name}
        aria-invalid={Boolean(error)}
        aria-describedby={`${id}-hint`}
        value={field.value}
        onValueChange={field.onChange}
        onBlur={field.onBlur}
      />
    </FieldShell>
  );
}

export function TextareaField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  id = name,
  ...props
}: FieldProps<T> & Omit<ComponentProps<"textarea">, "form" | "name">) {
  const { control, error } = useField({ form, name, label });
  return (
    <FieldShell {...{ name: id, label, description, error }}>
      <Textarea
        {...control}
        id={id}
        aria-describedby={`${id}-hint`}
        {...props}
      />
    </FieldShell>
  );
}

export function SelectField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  children,
}: FieldProps<T> & { children: ReactNode }) {
  const { control, error } = useField({ form, name, label });
  return (
    <FieldShell {...{ name, label, description, error }}>
      <NativeSelect {...control}>{children}</NativeSelect>
    </FieldShell>
  );
}

export function SubmitButton<T extends FieldValues>({
  form,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "form"> & { form: UseFormReturn<T> }) {
  const { isSubmitting } = form.formState;
  return (
    <Button type="submit" disabled={isSubmitting} {...props}>
      {isSubmitting ? "Memproses…" : children}
    </Button>
  );
}

/** Jalankan server action, tampilkan error di field yang tepat, atau panggil onSuccess. */
export function submitTo<T extends FieldValues>(
  form: UseFormReturn<T>,
  action: (values: T) => Promise<ActionResult>,
  onSuccess: (values: T, id?: string) => void,
) {
  return form.handleSubmit(async (values) => {
    const result = await callAction(() => action(values));
    if (result.ok) return onSuccess(values, result.id);
    const entries = Object.entries(result.fieldErrors ?? {});
    for (const [name, messages] of entries) {
      form.setError(name as FieldPath<T>, { message: messages?.[0] });
    }
    if (entries.length === 0) toast.error(result.error);
  });
}

/** Server action melempar error jika koneksi terputus; jadikan pesan biasa. */
export async function callAction(
  action: () => Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    return await action();
  } catch {
    return {
      ok: false,
      error: "Tidak bisa terhubung ke server. Periksa koneksi internet Anda.",
    };
  }
}
