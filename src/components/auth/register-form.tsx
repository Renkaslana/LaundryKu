"use client";

import {
  LockKeyhole,
  Mail,
  MessageCircle,
  Store,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { submitTo } from "@/components/app/form";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import type { RegisterFormInput } from "@/lib/schemas";
import { registerLaundry } from "@/server/actions/register";
import { AuthField } from "./auth-field";
import { Item, PanelHeading } from "./auth-motion";
import { AuthSubmit } from "./auth-submit";

const register = ({
  ownerName,
  laundryName,
  email,
  phone,
  password,
}: RegisterFormInput) =>
  registerLaundry({ ownerName, laundryName, email, phone, password });

export function RegisterForm({
  form,
}: {
  form: UseFormReturn<RegisterFormInput>;
}) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [fixingEmail, setFixingEmail] = useState(false);
  useEffect(() => {
    if (fixingEmail) form.setFocus("email", { shouldSelect: true });
  }, [fixingEmail, form]);
  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        onEdit={() => {
          setSentTo(null);
          setFixingEmail(true);
        }}
      />
    );
  }

  return (
    <>
      <PanelHeading
        mode="register"
        title="Mulai kelola laundry Anda lebih baik."
      >
        Buat akun LaundryKu dan mulai rapikan operasional bisnis Anda.
      </PanelHeading>
      {/* method: kalau skrip belum siap, password tidak boleh masuk ke alamat halaman. */}
      <form
        method="post"
        noValidate
        className="@container"
        onSubmit={submitTo(form, register, ({ email }) => {
          // Isiannya dibiarkan, supaya salah ketik email tinggal diperbaiki.
          setSentTo(email);
          setFixingEmail(false);
        })}
      >
        <div className="space-y-3.5">
          <Item>
            <AuthField
              form={form}
              name="ownerName"
              label="Nama Lengkap"
              icon={UserRound}
              autoComplete="name"
            />
          </Item>
          <Item>
            <AuthField
              form={form}
              name="laundryName"
              label="Nama Usaha Laundry"
              icon={Store}
              autoComplete="organization"
            />
          </Item>
          <Item>
            <AuthField
              form={form}
              name="email"
              label="Email"
              icon={Mail}
              type="email"
              autoComplete="email"
            />
          </Item>
          <Item>
            <AuthField
              form={form}
              name="phone"
              label="Nomor WhatsApp"
              icon={MessageCircle}
              type="tel"
              autoComplete="tel"
              placeholder="0812 3456 7890"
            />
          </Item>
          <Item className="grid gap-4 @md:grid-cols-2 @md:gap-3">
            <AuthField
              form={form}
              name="password"
              label="Password"
              icon={LockKeyhole}
              type="password"
              autoComplete="new-password"
              description="Minimal 8 karakter"
            />
            <AuthField
              form={form}
              name="confirmPassword"
              label="Konfirmasi Password"
              icon={LockKeyhole}
              type="password"
              autoComplete="new-password"
            />
          </Item>
        </div>
        <Item className="my-3">
          <AgreeField form={form} />
        </Item>
        <Item>
          <AuthSubmit busy={form.formState.isSubmitting && "Membuat akun"}>
            Buat Akun
          </AuthSubmit>
        </Item>
      </form>
    </>
  );
}

/** Komponen sendiri supaya terdaftar terakhir: saat gagal, fokus pindah ke isian pertama yang salah. */
function AgreeField({ form }: { form: UseFormReturn<RegisterFormInput> }) {
  const agreeError = form.formState.errors.agree?.message;
  return (
    <>
      <div className="flex items-start gap-2.5">
        <input
          id="agree"
          type="checkbox"
          aria-invalid={Boolean(agreeError)}
          aria-describedby="agree-hint"
          className="accent-primary mt-2.5 size-5 shrink-0"
          {...form.register("agree")}
        />
        <label htmlFor="agree" className="py-2.5 text-sm text-pretty">
          Saya menyetujui{" "}
          <LegalLink href="/syarat">Syarat dan Ketentuan</LegalLink> serta{" "}
          <LegalLink href="/privasi">Kebijakan Privasi</LegalLink>.
        </label>
      </div>
      <div id="agree-hint" className="empty:hidden">
        {agreeError && <FieldError>{agreeError}</FieldError>}
      </div>
    </>
  );
}

/** Tab baru, supaya isian form tidak hilang. */
function LegalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      className="text-primary font-semibold underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function CheckEmail({ email, onEdit }: { email: string; onEdit: () => void }) {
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
      <PanelHeading mode="register" title="Cek email Anda.">
        Kami mengirim tautan verifikasi ke{" "}
        <strong className="text-foreground break-all">{email}</strong>. Buka
        tautan itu untuk mulai memakai LaundryKu.
      </PanelHeading>
      <Button
        variant="outline"
        className="h-12 w-full rounded-xl text-base"
        onClick={resend}
        disabled={pending}
      >
        Kirim ulang email
      </Button>
      <Button
        variant="ghost"
        className="text-primary mt-2 h-12 w-full rounded-xl text-base"
        onClick={onEdit}
      >
        Email salah? Ubah
      </Button>
    </>
  );
}
