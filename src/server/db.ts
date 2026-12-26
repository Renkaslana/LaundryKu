import { requireRole } from "./auth";
import { prisma } from "./prisma";
import { scopeArgs } from "./tenant-scope";

/**
 * Satu-satunya pintu data untuk fitur owner/kasir. Setiap query dikunci ke satu laundry.
 * `laundryId` WAJIB berasal dari sesi server (requireRole), jangan dari form/URL.
 */
export function tenantDb(laundryId: bigint) {
  // Tipe TypeScript hilang saat runtime; undefined di `where` Prisma berarti "tanpa filter".
  if (typeof laundryId !== "bigint" || laundryId <= 0n) {
    throw new TypeError("tenantDb() butuh laundryId bigint yang valid");
  }
  return prisma.$extends({
    name: "tenant",
    query: {
      $allOperations({ model, operation, args, query }) {
        return query(scopeArgs(model, operation, args, laundryId) as never);
      },
    },
  });
}

/** Akses lintas-laundry untuk panel admin. Melempar error jika sesi bukan super_admin. */
export async function adminDb() {
  await requireRole("super_admin");
  return prisma;
}
