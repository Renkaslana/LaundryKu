"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown } from "lucide-react";
import { useId, useOptimistic, useState, useTransition } from "react";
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
import { cn } from "@/lib/utils";
import { callAction, SubmitButton, submitTo, TextareaField } from "./form";
import { useUnsaved } from "./unsaved";

type Props = {
  event: MessageEvent;
  values: TemplateInput;
  laundry: { name: string; address: string };
};

/** Sakelar langsung tersimpan. Isi pesan dan editornya dilipat supaya halaman tetap pendek. */
export function TemplateCard({ event, values, laundry }: Props) {
  const { label, trigger } = MESSAGE_EVENTS[event];
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const id = useId();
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
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          // Yang sedang diubah tidak ikut terlipat, supaya isiannya tidak hilang.
          onClick={() => setOpen(editing || !open)}
          className="focus-visible:ring-ring/50 flex min-h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md py-3 text-left outline-none focus-visible:ring-[3px]"
        >
          <ChevronDown
            className={cn(
              "text-muted-foreground size-5 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
              open && "rotate-180",
            )}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="block font-semibold">{label}</span>
            <span className="text-muted-foreground block text-sm">
              {trigger}
            </span>
          </span>
        </button>
        <label className="flex size-11 shrink-0 cursor-pointer items-center justify-end">
          <Switch
            checked={isActive}
            onCheckedChange={toggle}
            aria-label={`Kirim pesan ${label}`}
          />
        </label>
      </div>
      <div id={id} hidden={!open} className="space-y-4 pb-5">
        {editing ? (
          <TemplateForm
            {...{ event, values, laundry, isActive }}
            onClose={() => setEditing(false)}
          />
        ) : (
          <>
            <Preview body={values.body} laundry={laundry} />
            <Button variant="outline" onClick={() => setEditing(true)}>
              Ubah pesan
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function Preview({ body, laundry }: { body: string } & Pick<Props, "laundry">) {
  return (
    <p className="bg-status-done-soft max-w-prose rounded-lg p-3 break-words whitespace-pre-line">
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
  isActive,
  onClose,
}: Props & { isActive: boolean; onClose: () => void }) {
  const defaultBody = MESSAGE_EVENTS[event].body;
  const form = useForm<TemplateInput>({
    resolver: zodResolver(templateSchema),
    defaultValues: { body: values.body, isActive },
  });
  const body = useWatch({ control: form.control, name: "body" });

  useUnsaved(body !== values.body);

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
        ({ body }) => saveTemplate(event, { body, isActive }),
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
          <p className="mb-2 text-sm font-semibold">Sisipkan data</p>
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
          <p className="mb-2 text-sm font-semibold">Contoh hasil</p>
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
