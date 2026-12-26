"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, idSchema, serviceSchema } from "@/lib/schemas";
import { hasPrismaCode, invalid, requireTenant, runAction } from "../tenant";

const NOT_FOUND = { ok: false, error: "Layanan tidak ditemukan" } as const;

/** `id` null = layanan baru. */
export async function saveService(
  id: string | null,
  input: unknown,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db, user } = await requireTenant("owner");
    const parsed = serviceSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const data = {
      ...parsed.data,
      durationHours: Number(parsed.data.durationHours),
    };

    if (id === null) {
      const last = await db.service.aggregate({ _max: { sortOrder: true } });
      const sortOrder = (last._max.sortOrder ?? 0) + 1;
      await db.service.create({ data: { ...data, sortOrder } });
    } else {
      const serviceId = idSchema.safeParse(id);
      if (!serviceId.success) return NOT_FOUND;
      const where = { id: serviceId.data };
      const before = await db.service.findUnique({ where });
      if (!before) return NOT_FOUND;
      await db.$transaction(async (tx) => {
        const after = await tx.service.update({ where, data });
        if (!before.price.equals(after.price)) {
          await tx.activityLog.create({
            data: {
              userId: user.id,
              action: "service.price_changed",
              subjectType: "service",
              subjectId: after.id,
              changes: {
                from: before.price.toString(),
                to: after.price.toString(),
              },
            },
          });
        }
      });
    }
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

/** Layanan tidak dihapus karena bisa direferensikan order lama; cukup dinonaktifkan. */
export async function setServiceActive(
  id: string,
  isActive: boolean,
): Promise<ActionResult> {
  return runAction(async () => {
    const { db } = await requireTenant("owner");
    const serviceId = idSchema.safeParse(id);
    if (!serviceId.success) return NOT_FOUND;
    try {
      await db.service.update({
        where: { id: serviceId.data },
        data: { isActive: isActive === true },
      });
    } catch (error) {
      if (hasPrismaCode(error, "P2025")) return NOT_FOUND;
      throw error;
    }
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}
