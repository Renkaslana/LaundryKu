import Link from "next/link";
import { EmptyState } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <EmptyState
      title="Tidak ditemukan"
      action={
        <Button asChild>
          <Link href="/app">Kembali ke Beranda</Link>
        </Button>
      }
    >
      Data ini tidak ada atau sudah dihapus.
    </EmptyState>
  );
}
