"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { type ReactNode, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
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
import {
  type CashierEditInput,
  cashierEditSchema,
  type CashierInput,
  cashierSchema,
  type NewPasswordInput,
  newPasswordSchema,
} from "@/lib/schemas";
import {
  createCashier,
  resetCashierPassword,
  setCashierActive,
  updateCashier,
} from "@/server/actions/staff";
import { callAction, SubmitButton, submitTo, TextField } from "./form";

function FormDialog({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const CONTACT_HINT = "Kasir masuk dengan nomor atau email ini.";

export function AddCashierButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        Tambah kasir
      </Button>
      <FormDialog
        open={open}
        title="Tambah kasir"
        description="Isi nomor WhatsApp atau email, boleh keduanya."
        onClose={() => setOpen(false)}
      >
        <AddForm onDone={() => setOpen(false)} />
      </FormDialog>
    </>
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const form = useForm<CashierInput>({
    resolver: zodResolver(cashierSchema),
    defaultValues: { name: "", phone: "", email: "", password: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(form, createCashier, ({ name }) => {
        toast.success(`${name} sudah bisa masuk`);
        onDone();
      })}
    >
      <FieldGroup>
        <TextField form={form} name="name" label="Nama" autoComplete="off" />
        <TextField
          form={form}
          name="phone"
          label="Nomor WhatsApp"
          type="tel"
          autoComplete="off"
          placeholder="0812 3456 7890"
          description={CONTACT_HINT}
        />
        <TextField
          form={form}
          name="email"
          label="Email (opsional)"
          type="email"
          autoComplete="off"
        />
        <TextField
          form={form}
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          description="Minimal 8 karakter. Beritahukan langsung ke kasir."
        />
        <SubmitButton form={form}>Buat akun</SubmitButton>
      </FieldGroup>
    </form>
  );
}

export function CashierActions({
  cashier,
}: {
  cashier: CashierEditInput & { id: string; isActive: boolean };
}) {
  const [dialog, setDialog] = useState<"edit" | "password" | "off" | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const close = () => setDialog(null);

  function setActive(isActive: boolean) {
    startTransition(async () => {
      const result = await callAction(() =>
        setCashierActive(cashier.id, isActive),
      );
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(isActive ? "Kasir diaktifkan lagi" : "Kasir dinonaktifkan");
      close();
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => setDialog("edit")}>
        <Pencil aria-hidden />
        Ubah
      </Button>
      <Button variant="outline" onClick={() => setDialog("password")}>
        <KeyRound aria-hidden />
        Ganti password
      </Button>
      {cashier.isActive ? (
        <Button
          variant="outline"
          className="text-destructive"
          onClick={() => setDialog("off")}
        >
          Nonaktifkan
        </Button>
      ) : (
        <Button disabled={pending} onClick={() => setActive(true)}>
          Aktifkan lagi
        </Button>
      )}

      <FormDialog
        open={dialog === "edit"}
        title="Ubah kasir"
        description="Isi nomor WhatsApp atau email, boleh keduanya."
        onClose={close}
      >
        <EditForm cashier={cashier} onDone={close} />
      </FormDialog>
      <FormDialog
        open={dialog === "password"}
        title="Ganti password"
        description={`${cashier.name} akan keluar dari semua perangkat dan masuk lagi dengan password baru.`}
        onClose={close}
      >
        <PasswordForm id={cashier.id} onDone={close} />
      </FormDialog>
      <FormDialog
        open={dialog === "off"}
        title={`Nonaktifkan ${cashier.name}?`}
        description="Kasir ini langsung keluar dan tidak bisa masuk lagi. Riwayat order dan pembayarannya tetap ada."
        onClose={close}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={close}>
            Batal
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => setActive(false)}
          >
            Nonaktifkan
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}

function EditForm({
  cashier: { id, name, phone, email },
  onDone,
}: {
  cashier: CashierEditInput & { id: string };
  onDone: () => void;
}) {
  const form = useForm<CashierEditInput>({
    resolver: zodResolver(cashierEditSchema),
    defaultValues: { name, phone, email },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => updateCashier(id, values),
        () => {
          toast.success("Data kasir tersimpan");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <TextField form={form} name="name" label="Nama" autoComplete="off" />
        <TextField
          form={form}
          name="phone"
          label="Nomor WhatsApp"
          type="tel"
          autoComplete="off"
          description={CONTACT_HINT}
        />
        <TextField
          form={form}
          name="email"
          label="Email (opsional)"
          type="email"
          autoComplete="off"
        />
        <SubmitButton form={form}>Simpan</SubmitButton>
      </FieldGroup>
    </form>
  );
}

function PasswordForm({ id, onDone }: { id: string; onDone: () => void }) {
  const form = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(
        form,
        (values) => resetCashierPassword(id, values),
        () => {
          toast.success("Password diganti");
          onDone();
        },
      )}
    >
      <FieldGroup>
        <TextField
          form={form}
          name="password"
          label="Password baru"
          type="password"
          autoComplete="new-password"
          description="Minimal 8 karakter"
        />
        <SubmitButton form={form}>Ganti password</SubmitButton>
      </FieldGroup>
    </form>
  );
}
