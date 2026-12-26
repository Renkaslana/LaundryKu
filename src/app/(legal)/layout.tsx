import Link from "next/link";
import { Wordmark } from "@/components/wordmark";

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8 md:px-8 [&_h1]:pt-6 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight">
      <Link href="/" className="flex min-h-11 w-fit items-center">
        <Wordmark />
      </Link>
      {children}
    </main>
  );
}
