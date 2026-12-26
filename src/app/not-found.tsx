import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

/** Alamat yang tidak dikenal di seluruh situs. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4 py-10">
      <Wordmark />
      <h1 className="text-2xl font-bold tracking-tight">
        Halaman tidak ditemukan
      </h1>
      <p className="text-muted-foreground">
        Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.
      </p>
      <Button asChild className="self-start">
        <Link href="/">Ke halaman depan</Link>
      </Button>
    </main>
  );
}
