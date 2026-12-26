import "dotenv/config";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const alias = { "@": fileURLToPath(new URL("./src", import.meta.url)) };

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"] },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["tests/integration/**/*.test.ts"],
          globalSetup: "tests/integration/global-setup.ts",
          fileParallelism: false, // semua file berbagi satu database
          env: {
            DATABASE_URL: process.env.TEST_DATABASE_URL ?? "",
            BETTER_AUTH_SECRET: "test-only-secret-minimum-32-characters",
            BETTER_AUTH_URL: "http://localhost:3000",
            REDIS_URL: process.env.TEST_REDIS_URL ?? "",
            ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
          },
        },
      },
    ],
  },
});
