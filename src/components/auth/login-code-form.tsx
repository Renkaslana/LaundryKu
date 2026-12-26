"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { submitTo } from "@/components/app/form";
import { authClient, twoFactorError } from "@/lib/auth-client";
import { AuthField } from "./auth-field";
import { AuthHeading } from "./auth-heading";
import { AuthSubmit } from "./auth-submit";

const schema = z.object({ code: z.string().trim().min(1, "Isi kodenya") });

export function LoginCodeForm() {
  const router = useRouter();
  const [backup, setBackup] = useState(false);
  const [done, setDone] = useState(false);
  const form = useForm<z.input<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { code: "" },
  });
  return (
    <>
      <AuthHeading title="Satu langkah lagi">
        {backup
          ? "Masukkan salah satu kode cadangan yang Anda simpan. Setiap kode hanya bisa dipakai sekali."
          : "Masukkan 6 angka dari aplikasi autentikator di HP Anda."}
      </AuthHeading>
      <form
        method="post"
        noValidate
        onSubmit={submitTo(
          form,
          async ({ code }) => {
            const { error } = backup
              ? await authClient.twoFactor.verifyBackupCode({
                  code: code.trim(),
                })
              : await authClient.twoFactor.verifyTotp({
                  code: code.replace(/\s/g, ""),
                });
            if (!error) return { ok: true };
            const message = twoFactorError(error);
            return {
              ok: false,
              error: message,
              fieldErrors: { code: [message] },
            };
          },
          () => {
            setDone(true);
            router.replace("/app");
            router.refresh();
          },
        )}
      >
        <div className="space-y-6">
          <AuthField
            key={String(backup)}
            form={form}
            name="code"
            label={backup ? "Kode cadangan" : "Kode 6 angka"}
            icon={backup ? KeyRound : ShieldCheck}
            inputMode={backup ? "text" : "numeric"}
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
          />
          <AuthSubmit
            busy={
              done
                ? "Berhasil, membuka aplikasi"
                : form.formState.isSubmitting && "Memeriksa kode"
            }
          >
            Masuk
          </AuthSubmit>
        </div>
      </form>
      <div className="mt-4 flex flex-wrap justify-between gap-x-4">
        <button
          type="button"
          className="text-primary focus-visible:ring-ring/50 min-h-11 rounded-md font-semibold outline-none hover:underline focus-visible:ring-[3px]"
          onClick={() => {
            form.reset();
            setBackup(!backup);
          }}
        >
          {backup ? "Pakai aplikasi autentikator" : "Pakai kode cadangan"}
        </button>
        <Link
          href="/masuk"
          className="text-primary focus-visible:ring-ring/50 flex min-h-11 items-center rounded-md font-semibold outline-none hover:underline focus-visible:ring-[3px]"
        >
          Kembali ke halaman masuk
        </Link>
      </div>
    </>
  );
}
