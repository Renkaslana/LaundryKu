import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/server/auth";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: PageProps<"/masuk">) {
  const user = await getSession();
  if (user) redirect(user.role === "super_admin" ? "/admin" : "/app");
  // Better Auth mengalihkan ke sini dengan ?error= jika tautan verifikasi gagal.
  const { error } = await searchParams;
  if (!error) return null;
  return (
    <p role="status" className="bg-tone-blue-soft mb-5 rounded-xl p-3 text-sm">
      Tautan verifikasi tidak berlaku lagi. Masuk dengan email dan password
      Anda, kami kirim tautan baru.
    </p>
  );
}
