"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import { formatPhone } from "@/lib/phone";
import { type CustomerInput, customerSchema } from "@/lib/schemas";
import { saveCustomer } from "@/server/actions/customers";
import { SubmitButton, submitTo, TextareaField, TextField } from "./form";

type Saved = { id: string; name: string; phone: string };
type EditableCustomer = CustomerInput & { id: string };

export function CustomerDialog({
  open,
  customer,
  initialName,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** null = pelanggan baru */
  customer: EditableCustomer | null;
  initialName?: string;
  onClose: () => void;
  onSaved: (customer: Saved) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent variant="sheet">
        <DialogHeader>
          <DialogTitle>
            {customer ? "Ubah pelanggan" : "Tambah pelanggan"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Data kontak pelanggan
          </DialogDescription>
        </DialogHeader>
        <CustomerForm {...{ customer, initialName, onSaved }} />
      </DialogContent>
    </Dialog>
  );
}

export function EditCustomerButton({
  customer,
}: {
  customer: EditableCustomer;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Pencil aria-hidden />
        Ubah
      </Button>
      <CustomerDialog
        open={open}
        customer={customer}
        onClose={() => setOpen(false)}
        onSaved={() => setOpen(false)}
      />
    </>
  );
}

function CustomerForm({
  customer,
  initialName = "",
  onSaved,
}: {
  customer: EditableCustomer | null;
  initialName?: string;
  onSaved: (customer: Saved) => void;
}) {
  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
    defaultValues: customer
      ? { ...customer, phone: formatPhone(customer.phone) }
      : {
          name: initialName,
          phone: "",
          address: "",
          notes: "",
          waOptOut: false,
        },
  });
  return (
    <form
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(
        form,
        (values) => saveCustomer(customer?.id ?? null, values),
        ({ name, phone }, id) => {
          toast.success("Pelanggan tersimpan");
          onSaved({ id: id!, name, phone: formatPhone(phone) });
        },
      )}
    >
      <DialogBody>
        <FieldGroup>
          <TextField form={form} name="name" label="Nama" autoComplete="off" />
          <TextField
            form={form}
            name="phone"
            label="Nomor WhatsApp"
            type="tel"
            autoComplete="off"
            placeholder="0812 3456 7890"
          />
          <TextareaField
            form={form}
            name="address"
            label="Alamat (opsional)"
            rows={2}
          />
          <TextareaField
            form={form}
            name="notes"
            label="Catatan (opsional)"
            rows={2}
          />
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="accent-primary size-4"
              {...form.register("waOptOut")}
            />
            Jangan kirim WhatsApp ke pelanggan ini
          </label>
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Simpan pelanggan</SubmitButton>
      </DialogFooter>
    </form>
  );
}
