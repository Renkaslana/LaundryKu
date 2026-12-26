"use client";

import { EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <EmptyState
      title="Halaman gagal dimuat"
      action={<Button onClick={reset}>Coba lagi</Button>}
    >
      Periksa koneksi internet Anda, lalu coba lagi.
    </EmptyState>
  );
}
