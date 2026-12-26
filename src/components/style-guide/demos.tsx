"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { QtyInput } from "@/components/ui/qty-input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatRupiah } from "@/lib/format";
import { METHOD_LABELS } from "@/lib/payment";

const METHODS = (["cash", "qris", "transfer"] as const).map((value) => ({
  value,
  label: METHOD_LABELS[value],
}));

export function FormDemo() {
  const [weight, setWeight] = useState("3,5");
  const [pieces, setPieces] = useState("");
  const [money, setMoney] = useState("50000");
  const [method, setMethod] =
    useState<(typeof METHODS)[number]["value"]>("cash");
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        toast.success("Tersimpan");
      }}
    >
      <Field>
        <FieldLabel htmlFor="sg-name">Nama pelanggan</FieldLabel>
        <Input id="sg-name" placeholder="Rina Marlina" />
      </Field>
      <Field data-invalid>
        <FieldLabel htmlFor="sg-phone">Nomor WhatsApp</FieldLabel>
        <Input
          id="sg-phone"
          type="tel"
          defaultValue="0812"
          aria-invalid
          aria-describedby="sg-phone-error"
        />
        <FieldError id="sg-phone-error">
          Nomor WhatsApp tidak valid, contoh: 0812 3456 7890
        </FieldError>
      </Field>
      <div className="divide-y sm:col-span-2">
        <div className="flex min-h-14 items-center justify-between gap-3 py-2">
          <span className="font-semibold">Cuci Kering Setrika</span>
          <QtyInput
            label="Cuci Kering Setrika"
            unit="kg"
            step={10}
            decimal
            value={weight}
            onValueChange={setWeight}
          />
        </div>
        <div className="flex min-h-14 items-center justify-between gap-3 py-2">
          <span className="font-semibold">Bed Cover</span>
          <QtyInput
            label="Bed Cover"
            unit="pcs"
            value={pieces}
            onValueChange={setPieces}
          />
        </div>
      </div>
      <Field>
        <FieldLabel htmlFor="sg-money">Uang diterima</FieldLabel>
        <MoneyInput id="sg-money" value={money} onValueChange={setMoney} />
      </Field>
      <Field>
        <FieldLabel asChild>
          <span>Cara bayar</span>
        </FieldLabel>
        <Segmented
          label="Cara bayar"
          value={method}
          onValueChange={setMethod}
          options={METHODS}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="sg-service">Layanan</FieldLabel>
        <NativeSelect id="sg-service">
          <NativeSelectOption>Cuci Kering Setrika</NativeSelectOption>
          <NativeSelectOption>Bed Cover</NativeSelectOption>
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor="sg-notes">Catatan</FieldLabel>
        <Textarea id="sg-notes" placeholder="Luntur, pisahkan" />
      </Field>
      <Field orientation="horizontal" className="min-h-11">
        <Checkbox id="sg-check" defaultChecked />
        <FieldLabel htmlFor="sg-check">Kirim nota lewat WhatsApp</FieldLabel>
      </Field>
      <Field orientation="horizontal" className="min-h-11">
        <Switch id="sg-switch" defaultChecked />
        <FieldLabel htmlFor="sg-switch">Layanan aktif</FieldLabel>
      </Field>
      <div>
        <Button type="submit">Simpan</Button>
      </div>
    </form>
  );
}

export function DialogDemo() {
  const [received, setReceived] = useState("");
  return (
    <div className="flex flex-wrap gap-3">
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Konfirmasi</Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tandai 2 order selesai?</DialogTitle>
            <DialogDescription>
              2 pelanggan langsung dikabari lewat WhatsApp. Pesan tidak bisa
              ditarik.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Batal</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button>Tandai selesai</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline">Form pendek</Button>
        </DialogTrigger>
        <DialogContent variant="sheet">
          <DialogHeader>
            <DialogTitle>Terima pembayaran</DialogTitle>
            <DialogDescription>
              Sisa tagihan {formatRupiah(48000)}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field>
              <FieldLabel htmlFor="sg-received">Uang diterima</FieldLabel>
              <MoneyInput
                id="sg-received"
                value={received}
                onValueChange={setReceived}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button size="lg" className="w-full">
                Simpan pembayaran
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Button
        variant="outline"
        onClick={() => toast.success("Status menjadi Dicuci")}
      >
        Pemberitahuan
      </Button>
    </div>
  );
}
