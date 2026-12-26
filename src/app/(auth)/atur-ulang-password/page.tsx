import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ResetPasswordForm } from "@/components/auth/password-forms";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Atur ulang password",
  referrer: "no-referrer", // token ada di URL
};

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/atur-ulang-password">) {
  const { token } = await searchParams;
  if (typeof token === "string") return <ResetPasswordForm token={token} />;
  return (
    <>
      <AuthHeading title="Tautan tidak berlaku">
        Tautan sudah dipakai atau kedaluwarsa.
      </AuthHeading>
      <Button asChild className="w-full">
        <Link href="/lupa-password">Minta tautan baru</Link>
      </Button>
    </>
  );
}
