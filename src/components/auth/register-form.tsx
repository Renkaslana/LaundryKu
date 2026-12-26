"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { SubmitButton, submitTo, TextField } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { type RegisterInput, registerSchema } from "@/lib/schemas";
import { registerLaundry } from "@/server/actions/register";
import { AuthHeading } from "./auth-heading";

export function RegisterForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      laundryName: "",
      ownerName: "",
      phone: "",
      email: "",
      password: "",
    },
  });

  if (sentTo) return <CheckEmail email={sentTo} />;

  return (
    <>
      <AuthHeading title="Daftarkan laundry Anda">
        Gratis 30 hari dengan semua fitur Pro.
      </AuthHeading>
      <form
        noValidate
        onSubmit={submitTo(form, registerLaundry, (v) => setSentTo(v.email))}
      >
        <FieldGroup>
          <TextField
            form={form}
            name="laundryName"
            label="Nama laundry"
            autoComplete="organization"
          />
          <TextField
            form={form}
            name="ownerName"
            label="Nama pemilik"
            autoComplete="name"
          />
          <TextField
            form={form}
            name="phone"
            label="Nomor WhatsApp"
            type="tel"
            autoComplete="tel"
            placeholder="0812 3456 7890"
          />
          <TextField
            form={form}
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
          />
          <TextField
            form={form}
            name="password"
            label="Password"
            type="password"
            autoComplete="new-password"
            description="Minimal 8 karakter"
          />
          <SubmitButton form={form}>Daftar</SubmitButton>
        </FieldGroup>
      </form>
      <p className="text-muted-foreground mt-6 text-center text-sm">
        Sudah punya akun?{" "}
        <Link href="/masuk" className="text-primary font-medium underline">
          Masuk
        </Link>
      </p>
    </>
  );
}

function CheckEmail({ email }: { email: string }) {
  const [pending, setPending] = useState(false);
  async function resend() {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/masuk",
    });
    setPending(false);
    if (error) toast.error("Gagal mengirim ulang, coba beberapa saat lagi");
    else toast.success("Email verifikasi dikirim ulang");
  }
  return (
    <>
      <AuthHeading title="Cek email Anda">
        Kami mengirim tautan verifikasi ke{" "}
        <strong className="text-foreground break-all">{email}</strong>. Buka
        tautan itu untuk mulai memakai LaundryKu.
      </AuthHeading>
      <Button
        variant="outline"
        className="w-full"
        onClick={resend}
        disabled={pending}
      >
        Kirim ulang email
      </Button>
    </>
  );
}
