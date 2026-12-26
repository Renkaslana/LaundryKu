"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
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
import { NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import {
  formatDuration,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import { type ServiceInput, serviceSchema } from "@/lib/schemas";
import { saveService, setServiceActive } from "@/server/actions/services";
import {
  callAction,
  SelectField,
  SubmitButton,
  submitTo,
  TextField,
} from "./form";
import { EmptyState, PageHeader } from "./page-header";

export type ServiceRow = ServiceInput & { id: string; isActive: boolean };

export function ServicesManager({
  services,
  canEdit,
  nested = false,
}: {
  services: ServiceRow[];
  canEdit: boolean;
  /** Di dalam wizard, tombol utamanya adalah "Lanjut". */
  nested?: boolean;
}) {
  // undefined = tertutup, null = layanan baru
  const [editing, setEditing] = useState<ServiceRow | null | undefined>();
  const addButton = canEdit && (
    <Button
      variant={nested && services.length > 0 ? "outline" : "default"}
      onClick={() => setEditing(null)}
    >
      <Plus aria-hidden />
      Tambah layanan
    </Button>
  );
  return (
    <>
      <PageHeader
        plain={nested}
        title="Layanan & harga"
        description={
          canEdit
            ? "Perubahan harga tidak mengubah order yang sudah dibuat."
            : "Hanya pemilik yang bisa mengubah layanan."
        }
        action={services.length > 0 && addButton}
      />
      {services.length === 0 ? (
        <EmptyState title="Belum ada layanan" action={addButton}>
          {canEdit
            ? "Tambahkan layanan pertama Anda, misalnya Cuci Kering Setrika per kg."
            : "Minta pemilik menambahkan layanan."}
        </EmptyState>
      ) : (
        <ul className="bg-card shadow-card divide-y rounded-xl border">
          {services.map((service) => (
            <ServiceItem
              key={service.id}
              service={service}
              canEdit={canEdit}
              onEdit={() => setEditing(service)}
            />
          ))}
        </ul>
      )}
      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Ubah layanan" : "Tambah layanan"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Nama, satuan, harga, dan durasi layanan
            </DialogDescription>
          </DialogHeader>
          <ServiceForm
            service={editing ?? null}
            onDone={() => setEditing(undefined)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ServiceItem({
  service,
  canEdit,
  onEdit,
}: {
  service: ServiceRow;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const [active, setActive] = useOptimistic(service.isActive);
  const [, startTransition] = useTransition();
  const unit = UNIT_LABELS[service.unit];

  function toggle(next: boolean) {
    startTransition(async () => {
      setActive(next);
      const result = await callAction(() => setServiceActive(service.id, next));
      if (!result.ok) toast.error(result.error);
    });
  }

  return (
    <li className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <p className="font-medium break-words">
            {service.name}
            {!active && (
              <span className="text-muted-foreground font-normal">
                {" "}
                (nonaktif)
              </span>
            )}
          </p>
          <p className="text-muted-foreground text-sm">
            {formatDuration(Number(service.durationHours))}
            {service.minQty !== "0" &&
              `, minimal ${formatQty(service.minQty)} ${unit}`}
          </p>
        </div>
        <p className="shrink-0 text-sm font-semibold tabular-nums max-sm:mt-1">
          {formatRupiah(service.price)}
          <span className="text-muted-foreground font-normal">/{unit}</span>
        </p>
      </div>
      {canEdit && (
        <div className="flex items-center">
          <label className="flex size-11 items-center justify-center">
            <Switch
              checked={active}
              onCheckedChange={toggle}
              aria-label={`Aktifkan ${service.name}`}
            />
          </label>
          <Button
            variant="ghost"
            size="icon"
            onClick={onEdit}
            aria-label={`Ubah ${service.name}`}
          >
            <Pencil aria-hidden />
          </Button>
        </div>
      )}
    </li>
  );
}

function ServiceForm({
  service,
  onDone,
}: {
  service: ServiceRow | null;
  onDone: () => void;
}) {
  const form = useForm<ServiceInput>({
    resolver: zodResolver(serviceSchema),
    defaultValues: service ?? {
      name: "",
      unit: "kg",
      price: "",
      durationHours: "72",
      minQty: "0",
    },
  });
  const unit = useWatch({ control: form.control, name: "unit" });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => saveService(service?.id ?? null, values),
        () => {
          toast.success("Layanan tersimpan");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <TextField
          form={form}
          name="name"
          label="Nama layanan"
          placeholder="Cuci Kering Setrika"
        />
        <div className="grid grid-cols-2 items-start gap-4">
          <SelectField form={form} name="unit" label="Satuan">
            {Object.entries(UNIT_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </SelectField>
          <TextField
            form={form}
            name="price"
            label="Harga (Rp)"
            inputMode="numeric"
            placeholder="7000"
            suffix={`/${UNIT_LABELS[unit]}`}
          />
          <TextField
            form={form}
            name="durationHours"
            label="Durasi"
            inputMode="numeric"
            suffix="jam"
            description="24 = 1 hari"
          />
          <TextField
            form={form}
            name="minQty"
            label="Minimal order"
            inputMode="decimal"
            suffix={UNIT_LABELS[unit]}
            description="0 = tanpa minimal"
          />
        </div>
        <SubmitButton form={form}>Simpan layanan</SubmitButton>
      </FieldGroup>
    </form>
  );
}
