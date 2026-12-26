"use client";

import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { type ComponentProps, useId, useState } from "react";
import {
  type FieldPath,
  type FieldValues,
  get,
  type UseFormReturn,
} from "react-hook-form";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Isian halaman akun: berikon, dan password bisa diperlihatkan. */
export function AuthField<T extends FieldValues>({
  form,
  name,
  label,
  description,
  icon: Icon,
  type = "text",
  ...props
}: {
  form: UseFormReturn<T>;
  name: FieldPath<T>;
  label: string;
  description?: string;
  icon: LucideIcon;
} & Omit<ComponentProps<"input">, "form" | "name">) {
  const id = useId(); // form Masuk dan Daftar sempat ada bersamaan saat transisi
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const Toggle = visible ? EyeOff : Eye;
  const error = (
    get(form.formState.errors, name) as { message?: string } | undefined
  )?.message;
  return (
    <Field data-invalid={Boolean(error)} className="gap-2">
      <FieldLabel htmlFor={id} className="font-semibold">
        {label}
      </FieldLabel>
      <div className="relative">
        <Icon
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
        />
        <Input
          id={id}
          type={password && visible ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-hint`}
          {...form.register(name)}
          {...props}
          className={cn("h-12 rounded-xl pl-12", password && "pr-12")}
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Sembunyikan password" : "Lihat password"}
            aria-pressed={visible}
            aria-controls={id}
            onClick={() => setVisible(!visible)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-xl outline-none focus-visible:ring-[3px]"
          >
            <Toggle className="size-5" aria-hidden />
          </button>
        )}
      </div>
      <div id={`${id}-hint`} className="empty:hidden">
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          description && <FieldDescription>{description}</FieldDescription>
        )}
      </div>
    </Field>
  );
}
