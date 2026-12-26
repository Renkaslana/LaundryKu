import { SearchX } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <>
      <PageHeader title="Tidak ditemukan" />
      <EmptyState
        icon={SearchX}
        title="Laundry ini tidak ada"
        action={
          <Button asChild>
            <Link href="/admin/laundries">Ke daftar laundry</Link>
          </Button>
        }
      >
        Mungkin pendaftarannya sudah diganti, atau alamatnya salah.
      </EmptyState>
    </>
  );
}
