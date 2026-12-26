import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="isolate flex min-h-dvh flex-col items-center justify-center overflow-x-clip px-4 py-10">
      <div
        aria-hidden
        className="from-band to-sidebar absolute inset-x-0 top-0 -z-10 h-80 rounded-b-[2.5rem] bg-linear-to-b"
      />
      <Link href="/" className="mb-6">
        <Wordmark inverted />
      </Link>
      <div className="bg-card shadow-card w-full max-w-md rounded-xl border p-6 sm:p-8">
        {children}
      </div>
    </main>
  );
}
