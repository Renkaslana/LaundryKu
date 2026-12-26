"use client";

import { LockKeyhole, Mail, ShieldCheck, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { z } from "zod";
import { submitTo } from "@/components/app/form";
import { authClient } from "@/lib/auth-client";
import type { ActionResult } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { DemoAccount } from "@/server/demo-accounts";
import { AuthField } from "./auth-field";
import { Item, PanelHeading } from "./auth-motion";
import { AuthSubmit } from "./auth-submit";

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Isi email atau nomor WhatsApp"),
  password: z.string().min(1, "Password wajib diisi"),
  rememberMe: z.boolean(),
});
type Input = z.input<typeof loginSchema>;

const ROLE_ICON = {
  owner: Store,
  cashier: UserRound,
  super_admin: ShieldCheck,
};

/** Password benar, tetapi akunnya masih meminta kode dari aplikasi autentikator. */
const CODE_STEP = "kode";

async function signIn(values: Input): Promise<ActionResult> {
  const { data, error } = await authClient.signIn.email({
    email: values.identifier, // nomor WA diubah ke email di server
    password: values.password,
    rememberMe: values.rememberMe,
  });
  if (!error) {
    const needsCode = data && "twoFactorRedirect" in data;
    return { ok: true, id: needsCode ? CODE_STEP : undefined };
  }
  const message =
    error.status === 429
      ? "Terlalu banyak percobaan. Tunggu 1 menit lalu coba lagi."
      : error.code === "EMAIL_NOT_VERIFIED"
        ? "Email belum diverifikasi. Kami baru mengirim ulang tautannya, silakan cek email Anda. Kalau emailnya salah, daftar ulang saja."
        : error.code === "USER_INACTIVE"
          ? "Akun ini dinonaktifkan. Hubungi pemilik laundry."
          : error.status >= 500 || !error.status
            ? "Terjadi gangguan, silakan coba lagi."
            : "Email/nomor WhatsApp atau password salah.";
  return { ok: false, error: message, fieldErrors: { password: [message] } };
}

export function LoginForm({
  form,
  demoAccounts,
}: {
  form: UseFormReturn<Input>;
  demoAccounts: DemoAccount[];
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const identifier = useWatch({ control: form.control, name: "identifier" });
  return (
    <>
      <PanelHeading mode="login" title="Selamat datang kembali.">
        Masuk untuk melanjutkan pengelolaan bisnis laundry Anda.
      </PanelHeading>
      {/* method: kalau skrip belum siap, password tidak boleh masuk ke alamat halaman. */}
      <form
        ref={formRef}
        method="post"
        noValidate
        onSubmit={submitTo(form, signIn, (_, step) => {
          setDone(true);
          if (step === CODE_STEP) {
            router.replace("/kode-masuk");
            return;
          }
          router.replace("/app");
          router.refresh(); // buang cache router milik sesi sebelumnya
        })}
      >
        <Item className="mb-5">
          <AuthField
            form={form}
            name="identifier"
            label="Email atau nomor WhatsApp"
            icon={Mail}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Item>
        <Item>
          <AuthField
            form={form}
            name="password"
            label="Password"
            icon={LockKeyhole}
            type="password"
            autoComplete="current-password"
          />
        </Item>
        <Item className="my-2 flex items-center justify-between gap-4">
          <label className="flex min-h-11 items-center gap-2.5">
            <input
              type="checkbox"
              className="accent-primary size-5"
              {...form.register("rememberMe")}
            />
            Ingat saya
          </label>
          <Link
            href="/lupa-password"
            className="text-primary focus-visible:ring-ring/50 flex min-h-11 items-center rounded-md font-semibold outline-none hover:underline focus-visible:ring-[3px]"
          >
            Lupa password?
          </Link>
        </Item>
        <Item>
          <AuthSubmit
            busy={
              done
                ? "Berhasil, membuka aplikasi"
                : form.formState.isSubmitting && "Memeriksa akun"
            }
          >
            Masuk
          </AuthSubmit>
        </Item>
      </form>
      {demoAccounts.length > 0 && (
        <Item>
          <section aria-labelledby="demo" className="mt-6">
            <h2 id="demo" className="mb-2 text-sm font-semibold">
              Akun demo: pilih satu, lalu tekan Masuk
            </h2>
            <ul
              className={cn(
                "grid gap-2",
                demoAccounts.length > 3 ? "grid-cols-2" : "grid-cols-3",
              )}
            >
              {demoAccounts.map(({ role, email, password, label, note }) => {
                const Icon = ROLE_ICON[role];
                return (
                  <li key={email}>
                    <button
                      type="button"
                      aria-pressed={identifier === email}
                      title={note}
                      onClick={() => {
                        form.clearErrors();
                        form.setValue("identifier", email);
                        form.setValue("password", password);
                        // Menggulir ke tombol Masuk, dan Enter langsung masuk.
                        formRef.current
                          ?.querySelector<HTMLElement>("[type=submit]")
                          ?.focus();
                      }}
                      className={cn(
                        "focus-visible:ring-ring/50 flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 text-sm font-semibold transition-colors outline-none focus-visible:ring-[3px]",
                        identifier === email
                          ? "border-primary bg-selected"
                          : "bg-selected/60 hover:bg-selected border-transparent",
                      )}
                    >
                      <Icon className="text-primary size-5" aria-hidden />
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </Item>
      )}
    </>
  );
}
