"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, customerSchema, idSchema } from "@/lib/schemas";
import { hasPrismaCode, invalid, requireTenant, runAction } from "../tenant";

/** `id` null = pelanggan baru. */
export async function saveCustomer(
  id: string | null,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireTenant("owner", "cashier");
    const parsed = customerSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const data = {
      ...parsed.data,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
    };
    const notFound = { ok: false, error: "Pelanggan tidak ditemukan" } as const;
    let savedId = id;
    try {
      if (id === null) {
        const created = await db.customer.create({ data });
        savedId = String(created.id);
      } else {
        const customerId = idSchema.safeParse(id);
        if (!customerId.success) return notFound;
        await db.customer.update({ where: { id: customerId.data }, data });
      }
    } catch (error) {
      if (hasPrismaCode(error, "P2025")) return notFound;
      if (hasPrismaCode(error, "P2002")) {
        const message = "Nomor ini sudah terdaftar atas pelanggan lain";
        return {
          ok: false,
          error: message,
          fieldErrors: { phone: [message] },
        };
      }
      throw error;
    }
    revalidatePath("/app", "layout");
    return { ok: true, id: savedId ?? undefined };
  });
}
