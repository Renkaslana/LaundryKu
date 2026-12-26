import "dotenv/config";
import { prisma } from "../src/server/prisma";

// Paket §10. `trial` bukan paket, melainkan status langganan dengan fitur Pro.
const plans = [
  {
    code: "basic",
    name: "Basic",
    priceMonthly: 50_000,
    maxCashiers: 2,
    features: {
      whatsappNotifications: true,
      fullReports: false,
      export: false,
      autoReminders: false,
      customerProofUpload: false,
    },
  },
  {
    code: "pro",
    name: "Pro",
    priceMonthly: 100_000,
    maxCashiers: null,
    features: {
      whatsappNotifications: true,
      fullReports: true,
      export: true,
      autoReminders: true,
      customerProofUpload: true,
    },
  },
];

async function main() {
  for (const plan of plans) {
    // update kosong: seed ulang tidak menimpa harga/fitur yang sudah diubah admin.
    await prisma.plan.upsert({
      where: { code: plan.code },
      create: plan,
      update: {},
    });
  }
  console.log(`Seed selesai: ${plans.length} paket`);
}

main().finally(() => prisma.$disconnect());
