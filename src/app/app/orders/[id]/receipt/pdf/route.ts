import { idSchema } from "@/lib/schemas";
import { AuthError } from "@/server/auth";
import { getReceipt } from "@/server/receipt";
import { renderReceiptPdf } from "@/server/receipt-pdf";
import { requireTenantRead } from "@/server/tenant";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { db, laundryId } = await requireTenantRead("owner", "cashier");
    const id = idSchema.safeParse((await params).id);
    const receipt = id.success
      ? await getReceipt(db, laundryId, id.data)
      : null;
    if (!receipt) return new Response("Tidak ditemukan", { status: 404 });
    return new Response(new Uint8Array(await renderReceiptPdf(receipt)), {
      headers: {
        "Content-Type": "application/pdf",
        // Kode nota hanya berisi huruf, angka, dan tanda hubung.
        "Content-Disposition": `attachment; filename="${receipt.code}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    return new Response("Tidak diizinkan", {
      status: error.code === "UNAUTHENTICATED" ? 401 : 403,
    });
  }
}
