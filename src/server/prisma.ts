import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Client MENTAH tanpa isolasi tenant. Hanya untuk internal src/server
 * (ditegakkan ESLint). Kode fitur memakai tenantDb() / adminDb() dari ./db.
 */
function createPrisma() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL belum diisi");
  // adapter-pg v7 membuang offset timestamptz, jadi sesi wajib UTC. Tanpa ini, waktu meleset
  // 7 jam di server PostgreSQL yang zonanya WIB (prisma/orm#29662).
  const adapter = new PrismaPg({
    connectionString,
    options: "-c timezone=UTC",
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrisma();

// Hot reload Next.js di dev memuat ulang modul; tanpa ini koneksi menumpuk.
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
