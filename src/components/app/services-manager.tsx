"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { type Column, DataList } from "@/components/ui/data-list";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FieldGroup } from "@/components/ui/field";
import { NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import {
  formatDuration,
  formatQty,
  formatRupiah,
  UNIT_LABELS,
} from "@/lib/format";
import {
  type ActionResult,
  type ServiceInput,
  serviceSchema,
} from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { saveService, setServiceActive } from "@/server/actions/services";
import {
  callAction,
  MoneyField,
  SelectField,
  SubmitButton,
  submitTo,
  TextField,
} from "./form";
import { PageHeader, PageTitle } from "./page-header";

export type ServiceRow = ServiceInput & { id: string; isActive: boolean };

const OFF_NOTE = "Tidak muncul di order baru, order lama tetap.";

const COLUMNS: Column<ServiceRow>[] = [
  {
    key: "harga",
    header: "Harga",
    card: "side",
    align: "right",
    className: "whitespace-nowrap",
    cell: ({ price, unit }) => (
      <>
        <span className="font-semibold">{formatRupiah(price)}</span>
        <span className="text-muted-foreground">/{UNIT_LABELS[unit]}</span>
      </>
    ),
  },
  {
    key: "durasi",
    header: "Durasi",
    card: "detail",
    className: "whitespace-nowrap lg:pl-8",
    cell: ({ durationHours }) => (
      <>
        <span className="lg:hidden">Selesai dalam </span>
        {formatDuration(Number(durationHours))}
      </>
    ),
  },
  {
    key: "minimal",
    header: "Minimal",
    card: "detail",
    className: "whitespace-nowrap",
    cell: ({ minQty, unit }) =>
      minQty === "0" ? (
        <span className="text-muted-foreground max-lg:hidden">Tanpa</span>
      ) : (
        <>
          <span className="lg:hidden">Minimal </span>
          {formatQty(minQty)} {UNIT_LABELS[unit]}
        </>
      ),
  },
];

export function ServicesManager({
  services: saved,
  canEdit,
  note,
  nested = false,
}: {
  services: ServiceRow[];
  canEdit: boolean;
  note?: string;
  /** Di dalam wizard, tombol utamanya adalah "Lanjut". */
  nested?: boolean;
}) {
  // undefined = tertutup, null = layanan baru
  const [editing, setEditing] = useState<ServiceRow | null | undefined>();
  const [services, setActive] = useOptimistic(
    saved,
    (rows, change: Pick<ServiceRow, "id" | "isActive">) =>
      rows.map((row) => (row.id === change.id ? { ...row, ...change } : row)),
  );
  const [, startTransition] = useTransition();

  function toggle({ id, name }: ServiceRow, isActive: boolean) {
    startTransition(async () => {
      setActive({ id, isActive });
      const result = await callAction(() => setServiceActive(id, isActive));
      if (!result.ok) toast.error(result.error);
      else if (isActive) toast.success(`${name} dipakai lagi`);
      else toast.success(`${name} dimatikan`, { description: OFF_NOTE });
    });
  }

  const nameColumn: Column<ServiceRow> = {
    key: "nama",
    header: "Nama",
    card: "title",
    cell: (service) =>
      canEdit ? (
        <button
          type="button"
          data-row-link
          onClick={() => setEditing(service)}
          className="focus-visible:ring-ring/50 hover:text-primary-strong cursor-pointer rounded-sm text-left break-words outline-none focus-visible:ring-[3px]"
        >
          {service.name}
        </button>
      ) : (
        <span className="break-words">{service.name}</span>
      ),
  };
  const activeSwitch = (service: ServiceRow) => (
    <label className="inline-flex size-11 items-center justify-center max-lg:-mr-1.5 max-lg:justify-end">
      <Switch
        checked={service.isActive}
        onCheckedChange={(next) => toggle(service, next)}
        aria-label={`Pakai ${service.name} di order baru`}
      />
    </label>
  );
  const editColumns: Column<ServiceRow>[] = [
    {
      key: "aktif",
      header: "Aktif",
      card: "side",
      className: "w-24",
      cell: activeSwitch,
    },
    {
      key: "ubah",
      header: <span className="sr-only">Tindakan</span>,
      card: "none",
      align: "right",
      className: "w-28",
      cell: (service) => (
        <Button
          variant="outline"
          onClick={() => setEditing(service)}
          aria-label={`Ubah ${service.name}`}
        >
          <Pencil aria-hidden />
          Ubah
        </Button>
      ),
    },
  ];
  const hasMinimum = services.some(({ minQty }) => minQty !== "0");
  const columns = [
    nameColumn,
    ...COLUMNS.filter(({ key }) => key !== "minimal" || hasMinimum),
    ...(canEdit ? editColumns : []),
  ];
  const active = services.filter((service) => service.isActive);
  const inactive = services.filter((service) => !service.isActive);

  const Header = nested ? PageTitle : PageHeader;
  const addButton = canEdit && (
    <Button
      variant={nested && services.length > 0 ? "outline" : "default"}
      onClick={() => setEditing(null)}
    >
      <Plus aria-hidden />
      <span>
        Tambah<span className="max-sm:hidden"> layanan</span>
      </span>
    </Button>
  );
  return (
    <>
      <Header
        title={nested ? "Layanan & harga" : "Layanan"}
        description={
          canEdit
            ? "Perubahan harga tidak mengubah order yang sudah dibuat."
            : note
        }
        action={services.length > 0 && addButton}
      />
      {services.length === 0 ? (
        <EmptyState title="Belum ada layanan" action={addButton}>
          {canEdit
            ? "Tambahkan layanan pertama Anda, misalnya Cuci Kering Setrika per kg."
            : "Layanan yang ditambahkan pemilik muncul di sini."}
        </EmptyState>
      ) : (
        <div className="space-y-6">
          <DataList
            label="Layanan yang dipakai"
            columns={columns}
            rows={active}
            rowKey={(service) => service.id}
            rowClassName={canEdit ? "hover:bg-secondary/70 cursor-pointer" : ""}
            empty={
              <EmptyState framed={false} title="Tidak ada layanan yang aktif">
                Order baru butuh paling sedikit satu layanan aktif.
              </EmptyState>
            }
          />
          {inactive.length > 0 && (
            <section aria-labelledby="nonaktif" className="space-y-3">
              <div>
                <h2 id="nonaktif" className="font-bold">
                  Nonaktif
                </h2>
                <p className="text-muted-foreground text-sm">{OFF_NOTE}</p>
              </div>
              <DataList
                label="Layanan nonaktif"
                columns={columns}
                rows={inactive}
                rowKey={(service) => service.id}
                rowClassName={cn(
                  "text-muted-foreground",
                  canEdit && "hover:bg-secondary/70 cursor-pointer",
                )}
                empty={null}
              />
            </section>
          )}
        </div>
      )}
      <Dialog
        open={editing !== undefined}
        onOpenChange={(open) => !open && setEditing(undefined)}
      >
        <DialogContent variant="sheet">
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
  const [isActive, setActive] = useState(service?.isActive ?? true);
  const unit = useWatch({ control: form.control, name: "unit" });

  async function save(values: ServiceInput): Promise<ActionResult> {
    const result = await saveService(service?.id ?? null, values);
    if (!result.ok || !service || service.isActive === isActive) return result;
    return setServiceActive(service.id, isActive);
  }

  return (
    <form
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(form, save, () => {
        toast.success("Layanan tersimpan");
        onDone();
      })}
    >
      <DialogBody>
        <FieldGroup>
          <TextField
            form={form}
            name="name"
            label="Nama layanan"
            placeholder="Cuci Kering Setrika"
            autoComplete="off"
          />
          <div className="grid grid-cols-2 items-start gap-4">
            <SelectField form={form} name="unit" label="Satuan">
              {Object.entries(UNIT_LABELS).map(([value, label]) => (
                <NativeSelectOption key={value} value={value}>
                  {label}
                </NativeSelectOption>
              ))}
            </SelectField>
            <MoneyField
              form={form}
              name="price"
              label={`Harga per ${UNIT_LABELS[unit]}`}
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
          {service && (
            <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
              <span>
                <span className="block text-sm font-semibold">
                  Pakai di order baru
                </span>
                <span className="text-muted-foreground block text-sm">
                  Jika dimatikan, order lama tetap.
                </span>
              </span>
              <Switch checked={isActive} onCheckedChange={setActive} />
            </label>
          )}
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Simpan layanan</SubmitButton>
      </DialogFooter>
    </form>
  );
}
