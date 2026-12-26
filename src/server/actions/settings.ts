"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  type ActionResult,
  bankSchema,
  profileSchema,
  receiptSchema,
} from "@/lib/schemas";
import { deleteImage, InvalidImageError, saveImage } from "../storage";
import {
  invalid,
  requireTenant,
  requireTenantRead,
  runAction,
} from "../tenant";

export async function updateProfile(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId } = await requireTenant("owner");
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const { address, openingHours, ...rest } = parsed.data;
    await db.laundry.update({
      where: { id: laundryId },
      data: {
        ...rest,
        address: address || null,
        openingHours: openingHours || null,
      },
    });
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

export async function updateBank(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId, user } = await requireTenant("owner");
    const parsed = bankSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const data = {
      bankName: parsed.data.bankName || null,
      bankAccountName: parsed.data.bankAccountName || null,
      bankAccountNumber: parsed.data.bankAccountNumber || null,
    };
    // Rekening tujuan uang pelanggan: setiap perubahan harus terlacak.
    await db.$transaction([
      db.laundry.update({ where: { id: laundryId }, data }),
      db.activityLog.create({
        data: {
          userId: user.id,
          action: "laundry.bank_updated",
          subjectType: "laundry",
          subjectId: laundryId,
          changes: data,
        },
      }),
    ]);
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

export async function updateReceipt(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId } = await requireTenant("owner");
    const parsed = receiptSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await db.laundry.update({
      where: { id: laundryId },
      data: {
        ...parsed.data,
        receiptFooter: parsed.data.receiptFooter || null,
      },
    });
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

const IMAGE_COLUMNS = { logo: "logoPath", qris: "qrisPath" } as const;

/** `file` kosong berarti hapus gambar. */
export async function updateImage(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const { db, laundryId, user } = await requireTenant("owner");
    const kind = formData.get("kind");
    if (kind !== "logo" && kind !== "qris") {
      return { ok: false, error: "Jenis gambar tidak dikenal" };
    }
    const file = formData.get("file");
    const column = IMAGE_COLUMNS[kind];

    let key: string | null = null;
    if (file instanceof File) {
      try {
        key = await saveImage(file);
      } catch (error) {
        if (error instanceof InvalidImageError) {
          return { ok: false, error: error.message };
        }
        throw error;
      }
    }
    const before = await db.laundry.findUniqueOrThrow({
      where: { id: laundryId },
      select: { logoPath: true, qrisPath: true },
    });
    await db.$transaction([
      db.laundry.update({ where: { id: laundryId }, data: { [column]: key } }),
      db.activityLog.create({
        data: {
          userId: user.id,
          action: `laundry.${kind}_updated`,
          subjectType: "laundry",
          subjectId: laundryId,
          changes: { from: before[column], to: key },
        },
      }),
    ]);
    if (before[column]) await deleteImage(before[column]);
    revalidatePath("/app", "layout");
    return { ok: true };
  });
}

/** Dipakai tombol "Selesai" dan "Lewati" di wizard. */
export async function finishOnboarding() {
  const { db, laundryId } = await requireTenantRead("owner");
  await db.laundry.update({
    where: { id: laundryId },
    data: { onboardedAt: new Date() },
  });
  redirect("/app");
}
