"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, KeyRound, Pencil, Plus, UserX } from "lucide-react";
import { type ReactNode, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { CopyButton } from "@/components/copy-button";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FieldGroup } from "@/components/ui/field";
import { formatPhone } from "@/lib/phone";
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
  variant = "sheet",
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  variant?: "dialog" | "sheet";
  title: string;
  description: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent variant={variant}>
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

type Created = Pick<CashierInput, "name" | "phone" | "email">;

/** `hidden` hanya menyembunyikan tombolnya, supaya dialog cara masuk tetap terbuka. */
export function AddCashierButton({ hidden }: { hidden: boolean }) {
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  return (
    <>
      {!hidden && (
        <Button
          onClick={() => {
            setCreated(null);
            setOpen(true);
          }}
        >
          <Plus aria-hidden />
          <span>
            Tambah<span className="max-sm:hidden"> kasir</span>
          </span>
        </Button>
      )}
      <FormDialog
        open={open}
        title={created ? `Akun ${created.name} siap` : "Tambah kasir"}
        description={
          created
            ? "Sampaikan cara masuk ini ke kasir, beserta password yang tadi Anda buat."
            : "Isi nomor WhatsApp atau email, boleh keduanya."
        }
        onClose={() => setOpen(false)}
      >
        {created ? (
          <SignInGuide account={created} onDone={() => setOpen(false)} />
        ) : (
          <AddForm onDone={setCreated} />
        )}
      </FormDialog>
    </>
  );
}

function SignInGuide({
  account: { phone, email },
  onDone,
}: {
  account: Created;
  onDone: () => void;
}) {
  const page = `${location.origin}/masuk`;
  const ids = [phone.trim() && formatPhone(phone), email.trim()].filter(
    Boolean,
  );
  return (
    <>
      <DialogBody>
        <dl className="space-y-4 break-words">
          <div>
            <dt className="text-muted-foreground text-sm">Buka</dt>
            <dd className="font-semibold">{page}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground text-sm">Masuk dengan</dt>
            <dd className="font-semibold tabular-nums">{ids.join(" atau ")}</dd>
          </div>
        </dl>
      </DialogBody>
      <DialogFooter>
        <CopyButton
          text={`Masuk ke LaundryKu di ${page} dengan ${ids.join(" atau ")}.`}
        >
          Salin cara masuk
        </CopyButton>
        <Button autoFocus onClick={onDone}>
          Selesai
        </Button>
      </DialogFooter>
    </>
  );
}

function AddForm({ onDone }: { onDone: (created: Created) => void }) {
  const form = useForm<CashierInput>({
    resolver: zodResolver(cashierSchema),
    defaultValues: { name: "", phone: "", email: "", password: "" },
  });
  return (
    <form
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(form, createCashier, ({ name, phone, email }) =>
        onDone({ name, phone, email }),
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
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Buat akun</SubmitButton>
      </DialogFooter>
    </form>
  );
}

export function CashierActions({
  cashier,
  canEdit,
}: {
  /** Saat langganan habis hanya ganti password dan nonaktifkan yang diterima server. */
  canEdit: boolean;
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
      {!cashier.isActive && canEdit && (
        <Button disabled={pending} onClick={() => setActive(true)}>
          Aktifkan lagi
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            Tindakan
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {canEdit && (
            <DropdownMenuItem
              className="h-11"
              onSelect={() => setDialog("edit")}
            >
              <Pencil aria-hidden />
              Ubah data
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="h-11"
            onSelect={() => setDialog("password")}
          >
            <KeyRound aria-hidden />
            Ganti password
          </DropdownMenuItem>
          {cashier.isActive && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="h-11"
                onSelect={() => setDialog("off")}
              >
                <UserX aria-hidden />
                Nonaktifkan
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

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
        variant="dialog"
        title={`Nonaktifkan ${cashier.name}?`}
        description="Kasir ini langsung keluar dan tidak bisa masuk lagi. Riwayat order dan pembayarannya tetap ada."
        onClose={close}
      >
        <DialogFooter>
          <Button variant="outline" autoFocus onClick={close}>
            Batal
          </Button>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() => setActive(false)}
          >
            Nonaktifkan
          </Button>
        </DialogFooter>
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
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(
        form,
        (values) => updateCashier(id, values),
        () => {
          toast.success("Data kasir tersimpan");
          onDone();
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
            description={CONTACT_HINT}
          />
          <TextField
            form={form}
            name="email"
            label="Email (opsional)"
            type="email"
            autoComplete="off"
          />
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Simpan</SubmitButton>
      </DialogFooter>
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
      className="flex min-h-0 flex-col"
      onSubmit={submitTo(
        form,
        (values) => resetCashierPassword(id, values),
        () => {
          toast.success("Password diganti");
          onDone();
        },
      )}
    >
      <DialogBody>
        <FieldGroup>
          <TextField
            form={form}
            name="password"
            label="Password baru"
            type="password"
            autoComplete="new-password"
            description="Minimal 8 karakter"
          />
        </FieldGroup>
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Ganti password</SubmitButton>
      </DialogFooter>
    </form>
  );
}
