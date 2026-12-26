import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier";

const rawPrisma =
  "Prisma mentah tidak terisolasi per laundry. Pakai tenantDb()/adminDb() dari @/server/db (PRD §12.1).";

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "src/generated/**",
      "next-env.d.ts",
    ],
  },
  ...nextVitals,
  ...nextTypescript,
  prettier,
  {
    // Hanya src/server yang boleh memegang client mentah; seed & test butuh menyiapkan data.
    files: ["**/*.{ts,tsx,js,jsx,mjs}"],
    ignores: ["src/server/**", "prisma/**", "tests/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "**/server/prisma",
                "**/server/prisma.*",
                "@prisma/client",
                "@prisma/client/*",
                "@prisma/adapter-pg",
              ],
              message: rawPrisma,
            },
            {
              // enums.ts dan browser.ts tidak berisi client, jadi tetap boleh.
              regex: "generated/prisma(/(client|internal/.*)(\\.\\w+)?)?$",
              message: rawPrisma,
            },
            {
              // Yang boleh dipakai layar hanya fungsi di src/data, bukan isi mock-nya.
              group: ["@/data/mock", "@/data/mock/*"],
              message: "Ambil data lewat fungsi di src/data (PRD §21.1).",
            },
          ],
        },
      ],
    },
  },
  {
    // Lapisan data fase 1 harus tetap jalan tanpa backend.
    files: ["src/data/**", "src/types/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["@/server/*", "@/generated/*", "next/*"] },
      ],
    },
  },
];

export default config;
