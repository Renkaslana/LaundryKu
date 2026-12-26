"use client";

import { WifiOff } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeader title="Gagal dimuat" />
      <EmptyState
        icon={WifiOff}
        title="Halaman gagal dimuat"
        action={<Button onClick={reset}>Coba lagi</Button>}
      >
        Periksa koneksi internet Anda, lalu coba lagi.
      </EmptyState>
    </>
  );
}
