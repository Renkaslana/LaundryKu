import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Tidak memakai env() dari prisma/config: `prisma generate` harus bisa jalan tanpa .env.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
