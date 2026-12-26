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
          ],
        },
      ],
    },
  },
];

export default config;
