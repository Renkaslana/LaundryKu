"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FieldGroup } from "@/components/ui/field";
import type { WaDeviceStatus } from "@/generated/prisma/enums";
import { formatPhone } from "@/lib/phone";
import { type WaTokenInput, waTokenSchema } from "@/lib/schemas";
import {
  connectWhatsApp,
  getWhatsAppLink,
  type LinkResult,
  refreshWhatsApp,
  removeWhatsApp,
} from "@/server/actions/whatsapp";
import { callAction, SubmitButton, submitTo, TextField } from "./form";

type Device = { phone: string; status: WaDeviceStatus };

/** Tiga keadaan: belum ada token, token ada tapi nomor terputus, dan tersambung. */
export function WhatsAppConnection({ device }: { device: Device | null }) {
  if (!device) return <TokenForm />;
  const connected = device.status === "connected";
  const Icon = connected ? CircleCheck : CircleAlert;
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Icon
          aria-hidden
          className={
            connected
              ? "text-success size-6 shrink-0"
              : "text-destructive size-6 shrink-0"
          }
        />
        <div className="min-w-0">
          <p className="font-semibold">
            {connected ? "Tersambung" : "Nomor belum tersambung"}
          </p>
          <p className="text-muted-foreground text-sm">
            {connected ? (
              <>
                Pesan dikirim dari{" "}
                <span className="tabular-nums">
                  {formatPhone(device.phone)}
                </span>
              </>
            ) : (
              "Hubungkan HP laundry supaya pesan bisa terkirim."
            )}
          </p>
        </div>
      </div>
      {!connected && <LinkPanel />}
      <div className="flex flex-wrap gap-2">
        {connected && <CheckButton />}
        <RemoveButton />
      </div>
    </div>
  );
}

function TokenForm() {
  const form = useForm<WaTokenInput>({
    resolver: zodResolver(waTokenSchema),
    defaultValues: { token: "" },
  });
  return (
    <form
      noValidate
      onSubmit={submitTo(form, connectWhatsApp, () =>
        toast.success("Token tersimpan"),
      )}
    >
      <FieldGroup>
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            Daftar di{" "}
            <a
              href="https://fonnte.com"
              target="_blank"
              rel="noreferrer"
              className="text-primary-strong font-semibold underline underline-offset-4"
            >
              fonnte.com
            </a>{" "}
            dan tambahkan perangkat dengan nomor WhatsApp laundry. Biayanya
            dibayar langsung ke Fonnte.
          </li>
          <li>Di menu Device, salin token perangkat itu.</li>
          <li>Tempel tokennya di sini.</li>
        </ol>
        <TextField
          form={form}
          name="token"
          label="Token perangkat Fonnte"
          type="password"
          autoComplete="off"
          description="Disimpan terenkripsi. Jangan bagikan token ini ke siapa pun."
        />
        <SubmitButton form={form} className="sm:self-start">
          Hubungkan
        </SubmitButton>
      </FieldGroup>
    </form>
  );
}

const POLL_MS = 5000;
/** Setelah 2 menit dianggap kedaluwarsa, supaya halaman yang ditinggal tidak terus bertanya. */
const MAX_POLLS = 24;

type LinkInfo = Extract<LinkResult, { connected: false }>;

function LinkPanel() {
  const [link, setLink] = useState<LinkInfo | null>(null);
  const [expired, setExpired] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!link) return;
    let polls = 0;
    const timer = setInterval(async () => {
      if (++polls > MAX_POLLS) {
        clearInterval(timer);
        setLink(null);
        setExpired(true);
        return;
      }
      // Jika sudah tersambung, server memuat ulang halaman dan panel ini hilang.
      const result = await refreshWhatsApp().catch(() => null);
      if (result?.ok && result.connected) toast.success("WhatsApp tersambung");
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [link]);

  const load = (type: LinkInfo["type"]) =>
    startTransition(async () => {
      try {
        const result = await getWhatsAppLink(type);
        if (!result.ok) toast.error(result.error);
        else if (!result.connected) {
          setLink(result);
          setExpired(false);
        }
      } catch {
        toast.error("Tidak bisa terhubung ke server");
      }
    });

  return (
    <div className="space-y-5">
      {link && (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {link.type === "qr" ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL dari Fonnte
            <img
              src={`data:image/png;base64,${link.value}`}
              alt="QR untuk menghubungkan WhatsApp"
              className="size-56 shrink-0 rounded-lg border bg-white p-2"
            />
          ) : (
            <p className="bg-secondary shrink-0 rounded-lg px-5 py-4 text-center text-2xl font-bold tracking-widest">
              {link.value}
            </p>
          )}
          <div className="space-y-3">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Buka WhatsApp di HP laundry.</li>
              <li>Pilih menu Perangkat tertaut, lalu Tautkan perangkat.</li>
              <li>
                {link.type === "qr"
                  ? "Arahkan kamera ke QR ini."
                  : "Pilih Tautkan dengan nomor telepon, lalu ketik kode ini."}
              </li>
            </ol>
            <p role="status" className="text-muted-foreground text-sm">
              Menunggu WhatsApp tersambung…
            </p>
          </div>
        </div>
      )}
      {expired && (
        <p role="status" className="text-sm">
          Sudah kedaluwarsa. Tampilkan yang baru.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {link?.type !== "qr" && (
          <Button
            variant={link ? "outline" : "default"}
            disabled={pending}
            onClick={() => load("qr")}
          >
            Tampilkan QR
          </Button>
        )}
        {link?.type !== "code" && (
          <Button
            variant="outline"
            disabled={pending}
            onClick={() => load("code")}
          >
            Pakai kode di HP ini
          </Button>
        )}
      </div>
    </div>
  );
}

function CheckButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            const result = await refreshWhatsApp();
            if (!result.ok) toast.error(result.error);
            else if (result.connected) toast.success("WhatsApp tersambung");
            else toast.error("WhatsApp terputus");
          } catch {
            toast.error("Tidak bisa terhubung ke server");
          }
        })
      }
    >
      {pending ? "Mengecek…" : "Cek sambungan"}
    </Button>
  );
}

function RemoveButton() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <Button
        variant="outline"
        className="text-destructive"
        onClick={() => setOpen(true)}
      >
        Hapus sambungan
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Hapus sambungan WhatsApp?</DialogTitle>
            <DialogDescription>
              Pesan otomatis ke pelanggan berhenti dan token dihapus dari
              LaundryKu. Akun Fonnte Anda tidak berubah.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" autoFocus onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result = await callAction(removeWhatsApp);
                  if (result.ok) toast.success("Sambungan dihapus");
                  else toast.error(result.error);
                  setOpen(false);
                })
              }
            >
              {pending ? "Memproses…" : "Hapus sambungan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
