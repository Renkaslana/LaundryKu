"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useOptimistic, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import type { MessageEvent } from "@/generated/prisma/enums";
import { type TemplateInput, templateSchema } from "@/lib/schemas";
import {
  MESSAGE_EVENTS,
  renderTemplate,
  SAMPLE_VARIABLES,
} from "@/lib/whatsapp";
import { saveTemplate } from "@/server/actions/whatsapp";
import { callAction, SubmitButton, submitTo, TextareaField } from "./form";

type Props = {
  event: MessageEvent;
  values: TemplateInput;
  laundry: { name: string; address: string };
};

/** Sakelar langsung tersimpan; editor baru dibuka saat diminta supaya halaman tetap pendek. */
export function TemplateCard({ event, values, laundry }: Props) {
  const { label, trigger } = MESSAGE_EVENTS[event];
  const [editing, setEditing] = useState(false);
  const [isActive, setActive] = useOptimistic(values.isActive);
  const [, startTransition] = useTransition();

  const toggle = (next: boolean) =>
    startTransition(async () => {
      setActive(next);
      const result = await callAction(() =>
        saveTemplate(event, { body: values.body, isActive: next }),
      );
      if (!result.ok) toast.error(result.error);
      else toast.success(`Pesan "${label}" ${next ? "aktif" : "dimatikan"}`);
    });

  return (
    <div className="space-y-4 py-6 first:pt-0 last:pb-0">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block font-semibold">{label}</span>
          <span className="text-muted-foreground block text-sm">{trigger}</span>
        </span>
        <Switch
          checked={isActive}
          onCheckedChange={toggle}
          aria-label={`Kirim pesan ${label}`}
        />
      </label>
      {isActive &&
        (editing ? (
          <TemplateForm
            {...{ event, values, laundry }}
            onClose={() => setEditing(false)}
          />
        ) : (
          <>
            <Preview body={values.body} laundry={laundry} />
            <Button variant="outline" onClick={() => setEditing(true)}>
              Ubah pesan
            </Button>
          </>
        ))}
    </div>
  );
}

function Preview({ body, laundry }: { body: string } & Pick<Props, "laundry">) {
  return (
    <p className="bg-tone-green-soft max-w-prose rounded-lg p-3 break-words whitespace-pre-line">
      {renderTemplate(body, {
        ...SAMPLE_VARIABLES,
        laundry: laundry.name,
        alamat: laundry.address,
      })}
    </p>
  );
}

function TemplateForm({
  event,
  values,
  laundry,
  onClose,
}: Props & { onClose: () => void }) {
  const defaultBody = MESSAGE_EVENTS[event].body;
  const form = useForm<TemplateInput>({
    resolver: zodResolver(templateSchema),
    defaultValues: { body: values.body, isActive: true },
  });
  const body = useWatch({ control: form.control, name: "body" });

  function insert(variable: string) {
    const input = document.getElementById(
      `${event}-body`,
    ) as HTMLTextAreaElement | null;
    const at = input?.selectionStart ?? body.length;
    const end = input?.selectionEnd ?? at;
    form.setValue("body", body.slice(0, at) + variable + body.slice(end), {
      shouldValidate: true,
    });
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(at + variable.length, at + variable.length);
    });
  }

  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (input) => saveTemplate(event, input),
        () => {
          toast.success("Pesan tersimpan");
          onClose();
        },
      )}
    >
      <FieldGroup>
        <TextareaField
          form={form}
          name="body"
          id={`${event}-body`}
          label="Isi pesan"
          rows={5}
          autoFocus
        />
        <div>
          <p className="mb-2 text-sm font-medium">Sisipkan data</p>
          <div className="flex flex-wrap gap-2">
            {Object.keys(SAMPLE_VARIABLES).map((name) => (
              <Button
                key={name}
                type="button"
                variant="secondary"
                className="px-3 font-normal"
                onClick={() => insert(`{${name}}`)}
              >
                {name.replace("_", " ")}
              </Button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Contoh hasil</p>
          <Preview body={body} laundry={laundry} />
        </div>
        <div className="flex flex-wrap gap-2">
          <SubmitButton form={form}>Simpan pesan</SubmitButton>
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          {body !== defaultBody && (
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                form.setValue("body", defaultBody, { shouldValidate: true })
              }
            >
              Pakai teks bawaan
            </Button>
          )}
        </div>
      </FieldGroup>
    </form>
  );
}
