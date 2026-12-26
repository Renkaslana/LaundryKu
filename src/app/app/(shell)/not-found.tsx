import { SearchX } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Tidak ditemukan" />
      <EmptyState
        icon={SearchX}
        title="Data ini tidak ada"
        action={
          <Button asChild>
            <Link href="/app">Kembali ke Beranda</Link>
          </Button>
        }
      >
        Mungkin sudah dihapus, atau alamatnya salah.
      </EmptyState>
    </>
  );
}
