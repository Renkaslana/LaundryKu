"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { SubmitButton, submitTo, TextField } from "@/components/app/form";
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
import { authClient, twoFactorError } from "@/lib/auth-client";
import type { ActionResult } from "@/lib/schemas";

type Purpose = "enable" | "disable" | "codes";
type Step =
  | { name: "password"; purpose: Purpose }
  | { name: "scan"; image: string; secret: string; codes: string[] }
  | { name: "codes"; codes: string[] };

const PASSWORD_TEXT: Record<Purpose, { title: string; text: string }> = {
  enable: {
    title: "Aktifkan verifikasi dua langkah",
    text: "Siapkan aplikasi autentikator di HP, misalnya Google Authenticator. Masukkan password Anda untuk mulai.",
  },
  disable: {
    title: "Matikan verifikasi dua langkah?",
    text: "Setelah ini akun admin hanya dijaga password.",
  },
  codes: {
    title: "Buat ulang kode cadangan",
    text: "Kode cadangan yang lama tidak berlaku lagi.",
  },
};

const FORM = "flex min-h-0 flex-1 flex-col";

const failed = (
  field: string,
  error: { code?: string; status: number },
): ActionResult => {
  const message = twoFactorError(error);
  return { ok: false, error: message, fieldErrors: { [field]: [message] } };
};

export function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const Icon = enabled ? ShieldCheck : ShieldAlert;

  function close() {
    setStep(null);
    router.refresh();
  }
  return (
    <>
      <p
        className={
          enabled
            ? "text-status-done flex items-center gap-2 font-semibold"
            : "text-payment-partial flex items-center gap-2 font-semibold"
        }
      >
        <Icon className="size-5 shrink-0" aria-hidden />
        {enabled ? "Aktif" : "Belum aktif, akun ini hanya dijaga password"}
      </p>
      <div className="flex flex-wrap gap-2">
        {enabled ? (
          <>
            <Button
              variant="outline"
              onClick={() => setStep({ name: "password", purpose: "codes" })}
            >
              Buat ulang kode cadangan
            </Button>
            <Button
              variant="outline"
              className="text-destructive"
              onClick={() => setStep({ name: "password", purpose: "disable" })}
            >
              Matikan
            </Button>
          </>
        ) : (
          <Button
            onClick={() => setStep({ name: "password", purpose: "enable" })}
          >
            Aktifkan
          </Button>
        )}
      </div>
      <Dialog open={step !== null} onOpenChange={(open) => !open && close()}>
        {step && (
          <DialogContent
            variant="sheet"
            // Kode cadangan hanya tampil sekali, jadi tidak tertutup karena salah klik.
            onPointerDownOutside={(event) =>
              step.name !== "password" && event.preventDefault()
            }
          >
            {step.name === "password" && (
              <PasswordStep
                purpose={step.purpose}
                onDone={(next) => (next ? setStep(next) : close())}
              />
            )}
            {step.name === "scan" && (
              <ScanStep
                step={step}
                onDone={() => setStep({ name: "codes", codes: step.codes })}
              />
            )}
            {step.name === "codes" && (
              <CodesStep codes={step.codes} onDone={close} />
            )}
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

const passwordSchema = z.object({
  password: z.string().min(1, "Password wajib diisi"),
});

function PasswordStep({
  purpose,
  onDone,
}: {
  purpose: Purpose;
  onDone: (next?: Step) => void;
}) {
  const form = useForm<z.input<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: "" },
  });

  async function run({ password }: { password: string }) {
    if (purpose === "disable") {
      const { error } = await authClient.twoFactor.disable({ password });
      if (error) return failed("password", error);
      toast.success("Verifikasi dimatikan");
      onDone();
      return OK;
    }
    if (purpose === "codes") {
      const { data, error } = await authClient.twoFactor.generateBackupCodes({
        password,
      });
      if (error) return failed("password", error);
      onDone({ name: "codes", codes: data.backupCodes });
      return OK;
    }
    const { data, error } = await authClient.twoFactor.enable({ password });
    if (error) return failed("password", error);
    if (data.method !== "totp") return failed("password", { status: 500 });
    const { default: QRCode } = await import("qrcode");
    onDone({
      name: "scan",
      image: await QRCode.toDataURL(data.totpURI, { width: 400, margin: 1 }),
      secret: new URL(data.totpURI).searchParams.get("secret") ?? "",
      codes: data.backupCodes,
    });
    return OK;
  }

  const { title, text } = PASSWORD_TEXT[purpose];
  return (
    <form
      method="post"
      noValidate
      className={FORM}
      onSubmit={submitTo(form, run, () => {})}
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{text}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <TextField
          form={form}
          name="password"
          label="Password Anda"
          type="password"
          autoComplete="current-password"
        />
      </DialogBody>
      <DialogFooter>
        <SubmitButton
          form={form}
          variant={purpose === "disable" ? "destructive" : "default"}
        >
          {purpose === "disable" ? "Matikan" : "Lanjut"}
        </SubmitButton>
      </DialogFooter>
    </form>
  );
}

const OK: ActionResult = { ok: true };

const codeSchema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Isi 6 angka yang tampil di aplikasi")),
});

function ScanStep({
  step,
  onDone,
}: {
  step: Extract<Step, { name: "scan" }>;
  onDone: () => void;
}) {
  const form = useForm<z.input<typeof codeSchema>>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
  });
  return (
    <form
      method="post"
      noValidate
      className={FORM}
      onSubmit={submitTo(
        form,
        async ({ code }) => {
          const { error } = await authClient.twoFactor.verifyTotp({ code });
          return error ? failed("code", error) : OK;
        },
        onDone,
      )}
    >
      <DialogHeader>
        <DialogTitle>Pindai dengan aplikasi autentikator</DialogTitle>
        <DialogDescription>
          Setelah dipindai, masukkan 6 angka yang muncul di aplikasi.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL, dibuat di browser */}
        <img
          src={step.image}
          alt="Kode QR untuk aplikasi autentikator"
          className="mx-auto size-48 rounded-lg border"
        />
        <details className="text-sm">
          <summary className="text-primary-strong flex min-h-11 cursor-pointer items-center font-semibold">
            Tidak bisa memindai?
          </summary>
          <p>
            Pilih &quot;Masukkan kunci&quot; di aplikasi, lalu ketik:{" "}
            <span className="font-mono font-semibold break-all">
              {step.secret}
            </span>
          </p>
        </details>
        <TextField
          form={form}
          name="code"
          label="Kode 6 angka"
          inputMode="numeric"
          autoComplete="one-time-code"
        />
      </DialogBody>
      <DialogFooter>
        <SubmitButton form={form}>Aktifkan</SubmitButton>
      </DialogFooter>
    </form>
  );
}

function CodesStep({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Simpan kode cadangan ini</DialogTitle>
        <DialogDescription>
          Untuk masuk jika HP Anda hilang. Setiap kode hanya sekali pakai, dan
          daftar ini tidak ditampilkan lagi.
        </DialogDescription>
      </DialogHeader>
      <DialogBody className="space-y-4">
        <ul className="bg-secondary grid grid-cols-2 gap-2 rounded-lg p-4 text-center font-mono">
          {codes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>
        <CopyButton text={codes.join("\n")}>Salin semua</CopyButton>
      </DialogBody>
      <DialogFooter>
        <Button onClick={onDone}>Sudah saya simpan</Button>
      </DialogFooter>
    </>
  );
}
