import { ArrowLeft, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/app/print-button";
import { ReceiptPaper } from "@/components/app/receipt-paper";
import { Button } from "@/components/ui/button";
import { idSchema } from "@/lib/schemas";
import { getReceipt, qrSvgUrl } from "@/server/receipt";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Nota" };

/** Di luar (shell) supaya yang tercetak hanya nota, tanpa menu. */
export default async function ReceiptPage({
  params,
}: PageProps<"/app/orders/[id]/receipt">) {
  const { db, laundryId } = await requireTenantPage("owner", "cashier");
  const id = idSchema.safeParse((await params).id);
  if (!id.success) notFound();
  const receipt = await getReceipt(db, laundryId, id.data);
  if (!receipt) notFound();
  const qr = await qrSvgUrl(receipt.statusUrl);

  return (
    <main className="app-theme pb-8 print:p-0">
      <div className="bg-card mb-6 border-b print:hidden">
        <div className="mx-auto flex min-h-15 max-w-2xl items-center gap-2 px-4 py-2">
          <Button asChild variant="ghost" size="icon" className="-ml-3">
            <Link href={`/app/orders/${id.data}`} aria-label="Kembali ke order">
              <ArrowLeft className="size-5" aria-hidden />
            </Link>
          </Button>
          <h1 className="mr-auto text-lg font-bold">Nota</h1>
          <Button asChild variant="outline">
            <a href={`/app/orders/${id.data}/receipt/pdf`} download>
              <Download aria-hidden />
              <span className="max-sm:sr-only">Unduh</span> PDF
            </a>
          </Button>
          <PrintButton targetId="nota" />
        </div>
      </div>
      <ReceiptPaper receipt={receipt} qr={qr} />
    </main>
  );
}
