import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mb-6 self-center">
        <Wordmark />
      </Link>
      <div className="bg-card rounded-xl border p-6 sm:p-8">{children}</div>
    </main>
  );
}
