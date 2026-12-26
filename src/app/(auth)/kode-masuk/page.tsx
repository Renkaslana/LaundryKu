import type { Metadata } from "next";
import { LoginCodeForm } from "@/components/auth/login-code-form";

export const metadata: Metadata = { title: "Kode masuk" };

/** Langkah kedua untuk akun dengan verifikasi dua langkah. Tanpa cookie dari langkah pertama, kodenya ditolak. */
export default function LoginCodePage() {
  return <LoginCodeForm />;
}
