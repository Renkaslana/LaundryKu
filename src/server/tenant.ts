import { redirect } from "next/navigation";
import type { ActionFailure, ActionResult } from "@/lib/schemas";
import { isReadOnlyStatus } from "@/lib/subscription";
import { AuthError, requireRole } from "./auth";
import { tenantDb } from "./db";
import { currentSubscription } from "./plan";

type TenantRole = "owner" | "cashier";

/** Langganan habis: data tetap bisa dilihat, tetapi tidak bisa diubah (§7.6). */
export class ReadOnlyError extends Error {
  override name = "ReadOnlyError";
}

/**
 * Untuk membaca data, dan sedikit aksi yang harus tetap jalan saat langganan habis (membayar
 * langganan, memutus WhatsApp, mengeluarkan kasir). Aksi lain memakai requireTenant().
 */
export async function requireTenantRead(
  ...roles: [TenantRole, ...TenantRole[]]
) {
  const user = await requireRole(...roles);
  if (!user.laundryId || !user.laundry) throw new AuthError("FORBIDDEN");
  if (user.laundry.status !== "active" || user.laundry.deletedAt) {
    throw new AuthError("SUSPENDED");
  }
  return { user, laundryId: user.laundryId, db: tenantDb(user.laundryId) };
}

/**
 * Pintu masuk server action yang mengubah data: cek role dan langganan, lalu beri db yang terkunci
 * ke laundry milik sesi.
 */
export async function requireTenant(...roles: [TenantRole, ...TenantRole[]]) {
  const tenant = await requireTenantRead(...roles);
  const subscription = await currentSubscription(tenant.db);
  if (isReadOnlyStatus(subscription?.status)) throw new ReadOnlyError();
  return tenant;
}

/** Untuk halaman: hanya membaca, dan mengalihkan, bukan melempar error. */
export async function requireTenantPage(
  ...roles: [TenantRole, ...TenantRole[]]
) {
  try {
    return await requireTenantRead(...roles);
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (error.code === "UNAUTHENTICATED") redirect("/masuk");
    if (error.code === "SUSPENDED") redirect("/akun-nonaktif");
    // Super admin tidak punya laundry; /app akan menolaknya lagi, jadi jangan dialihkan ke sana.
    const user = await requireRole("super_admin", "owner", "cashier");
    redirect(user.role === "super_admin" ? "/admin" : "/app");
  }
}

/** Ubah error yang bisa dijelaskan menjadi pesan untuk pengguna; sisanya dicatat di log. */
export async function runAction<T = ActionResult>(
  action: () => Promise<T | ActionFailure>,
): Promise<T | ActionFailure> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof ReadOnlyError) {
      return {
        ok: false,
        error:
          "Langganan habis, jadi data hanya bisa dilihat. Minta pemilik memperpanjang di menu Langganan.",
      };
    }
    if (error instanceof AuthError) {
      return {
        ok: false,
        error:
          error.code === "UNAUTHENTICATED"
            ? "Sesi Anda berakhir, silakan masuk lagi"
            : error.code === "SUSPENDED"
              ? "Akun laundry ini dinonaktifkan. Hubungi admin LaundryKu."
              : "Anda tidak punya izin untuk tindakan ini",
      };
    }
    console.error(error);
    return { ok: false, error: "Gagal menyimpan, silakan coba lagi" };
  }
}

export function invalid(error: {
  issues: { path: PropertyKey[]; message: string }[];
}): ActionFailure {
  const fieldErrors: Record<string, string[]> = {};
  for (const { path, message } of error.issues) {
    (fieldErrors[String(path[0] ?? "root")] ??= []).push(message);
  }
  return { ok: false, error: "Periksa lagi isian Anda", fieldErrors };
}

/** P2002: melanggar unique. P2025: baris tidak ada (atau milik laundry lain). */
export function hasPrismaCode(
  error: unknown,
  code: "P2002" | "P2003" | "P2025",
) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}
