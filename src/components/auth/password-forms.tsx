"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { SubmitButton, submitTo, TextField } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { passwordSchema } from "@/lib/schemas";
import { AuthHeading } from "./auth-heading";

const emailSchema = z.object({
  email: z.string().trim().pipe(z.email("Email tidak valid")),
});

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const form = useForm<z.input<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });
  if (sent) {
    return (
      <>
        <AuthHeading title="Cek email Anda">
          Jika email itu terdaftar, tautan untuk membuat password baru sudah
          kami kirim.
        </AuthHeading>
        <Button asChild variant="outline" className="w-full">
          <Link href="/masuk">Kembali ke halaman masuk</Link>
        </Button>
      </>
    );
  }
  return (
    <>
      <AuthHeading title="Lupa password">
        Isi email akun Anda, kami kirim tautan untuk membuat password baru.
      </AuthHeading>
      <form
        noValidate
        onSubmit={submitTo(
          form,
          async ({ email }) => {
            const { error } = await authClient.requestPasswordReset({
              email,
              redirectTo: "/atur-ulang-password",
            });
            return error
              ? { ok: false, error: "Gagal mengirim, coba beberapa saat lagi" }
              : { ok: true };
          },
          () => setSent(true),
        )}
      >
        <FieldGroup>
          <TextField
            form={form}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <SubmitButton form={form}>Kirim tautan</SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}

const resetSchema = z.object({ password: passwordSchema });

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm<z.input<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "" },
  });
  return (
    <>
      <AuthHeading title="Buat password baru">
        Setelah disimpan, semua perangkat yang sedang masuk akan dikeluarkan.
      </AuthHeading>
      <form
        noValidate
        onSubmit={submitTo(
          form,
          async ({ password }) => {
            const { error } = await authClient.resetPassword({
              newPassword: password,
              token,
            });
            return error
              ? {
                  ok: false,
                  error: "Tautan sudah tidak berlaku. Minta tautan baru.",
                }
              : { ok: true };
          },
          () => {
            toast.success("Password diganti, silakan masuk");
            router.push("/masuk");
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
          <SubmitButton form={form}>Simpan password</SubmitButton>
        </FieldGroup>
      </form>
    </>
  );
}
