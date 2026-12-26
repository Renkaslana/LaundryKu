"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { SubmitButton, submitTo, TextField } from "@/components/app/form";
import { FieldGroup } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import type { ActionResult } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import type { DemoAccount } from "@/server/demo-accounts";
import { AuthHeading } from "./auth-heading";

const schema = z.object({
  identifier: z.string().trim().min(1, "Isi email atau nomor WhatsApp"),
  password: z.string().min(1, "Password wajib diisi"),
  rememberMe: z.boolean(),
});
type Input = z.input<typeof schema>;

async function signIn(values: Input): Promise<ActionResult> {
  const { error } = await authClient.signIn.email({
    email: values.identifier, // nomor WA diubah ke email di server
    password: values.password,
    rememberMe: values.rememberMe,
  });
  if (!error) return { ok: true };
  const message =
    error.status === 429
      ? "Terlalu banyak percobaan. Tunggu 1 menit lalu coba lagi."
      : error.code === "EMAIL_NOT_VERIFIED"
        ? "Email belum diverifikasi. Kami baru mengirim ulang tautannya, silakan cek email Anda."
        : error.code === "USER_INACTIVE"
          ? "Akun ini dinonaktifkan. Hubungi pemilik laundry."
          : error.status >= 500 || !error.status
            ? "Terjadi gangguan, silakan coba lagi."
            : "Email/nomor WhatsApp atau password salah.";
  return { ok: false, error: message, fieldErrors: { password: [message] } };
}

export function LoginForm({
  notice,
  demoAccounts,
}: {
  notice?: string;
  demoAccounts: DemoAccount[];
}) {
  const router = useRouter();
  const form = useForm<Input>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: "", password: "", rememberMe: true },
  });
  const formRef = useRef<HTMLFormElement>(null);
  const identifier = useWatch({ control: form.control, name: "identifier" });
  return (
    <>
      <AuthHeading title="Masuk ke LaundryKu" />
      {notice && (
        <p role="status" className="bg-secondary mb-6 rounded-lg p-3 text-sm">
          {notice}
        </p>
      )}
      <form
        ref={formRef}
        noValidate
        onSubmit={submitTo(form, signIn, () => {
          router.replace("/app");
          router.refresh(); // buang cache router milik sesi sebelumnya
        })}
      >
        <FieldGroup>
          <TextField
            form={form}
            name="identifier"
            label="Email atau nomor WhatsApp"
            autoComplete="username"
            autoCapitalize="none"
          />
          <TextField
            form={form}
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
          />
          <div className="flex items-center justify-between gap-4 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="accent-primary size-4"
                {...form.register("rememberMe")}
              />
              Ingat saya
            </label>
            <Link
              href="/lupa-password"
              className="text-primary flex min-h-11 items-center font-medium"
            >
              Lupa password?
            </Link>
          </div>
          <SubmitButton form={form}>Masuk</SubmitButton>
        </FieldGroup>
      </form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        Belum punya akun?{" "}
        <Link href="/daftar" className="text-primary font-medium underline">
          Daftar gratis
        </Link>
      </p>
      {demoAccounts.length > 0 && (
        <section aria-labelledby="demo" className="mt-6 border-t pt-6">
          <h2 id="demo" className="font-semibold">
            Akun demo
          </h2>
          <p className="text-muted-foreground mb-3 text-sm">
            Klik salah satu, lalu tekan Masuk.
          </p>
          <ul className="space-y-2">
            {demoAccounts.map(({ email, password, label, note }) => (
              <li key={email}>
                <button
                  type="button"
                  aria-pressed={identifier === email}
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
                    "focus-visible:ring-ring/50 min-h-11 w-full rounded-lg border px-3 py-2 text-left text-sm outline-none focus-visible:ring-[3px]",
                    identifier === email
                      ? "border-primary bg-tone-blue-soft"
                      : "hover:bg-secondary",
                  )}
                >
                  <span className="block font-medium">{label}</span>
                  <span className="text-muted-foreground block">{note}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
