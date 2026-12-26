import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/server/auth";
import { demoAccounts } from "@/server/demo-accounts";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: PageProps<"/masuk">) {
  const user = await getSession();
  if (user) redirect(user.role === "super_admin" ? "/admin" : "/app");
  // Better Auth mengalihkan ke sini dengan ?error= jika tautan verifikasi gagal.
  const { error } = await searchParams;
  return (
    <LoginForm
      demoAccounts={demoAccounts()}
      notice={
        error
          ? "Tautan verifikasi tidak berlaku lagi. Masuk dengan email dan password Anda, kami kirim tautan baru."
          : undefined
      }
    />
  );
}
