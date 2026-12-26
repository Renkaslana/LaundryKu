import { idSchema } from "@/lib/schemas";
import { getSession } from "@/server/auth";
import { adminDb, tenantDb } from "@/server/db";
import { readImage } from "@/server/storage";

/** Bukti bayar langganan: hanya untuk admin LaundryKu dan owner laundry pengirimnya. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const notFound = () => new Response("Tidak ditemukan", { status: 404 });
  const id = idSchema.safeParse((await params).id);
  const user = await getSession();
  if (!id.success || !user) return notFound();
  const query = {
    where: { id: id.data },
    select: { proofPath: true },
  } as const;
  const payment =
    user.role === "super_admin"
      ? await (await adminDb()).subscriptionPayment.findUnique(query)
      : user.role === "owner" && user.laundryId
        ? await tenantDb(user.laundryId).subscriptionPayment.findUnique(query)
        : null;
  const image = payment?.proofPath && (await readImage(payment.proofPath));
  if (!image) return notFound();
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
