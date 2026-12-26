import { prisma } from "@/server/prisma";

export async function resetDb() {
  await prisma.$executeRaw`TRUNCATE laundries, users, plans, verifications RESTART IDENTITY CASCADE`;
}

/** Satu laundry lengkap: owner, layanan, pelanggan, langganan, dan satu order. */
export async function createLaundry(slug: string, planId: bigint) {
  const laundry = await prisma.laundry.create({
    data: {
      name: `Laundry ${slug}`,
      slug,
      ownerName: "Pemilik",
      phone: "6281200000000",
      email: `${slug}@example.test`,
    },
  });
  const laundryId = laundry.id;
  const owner = await prisma.user.create({
    data: {
      laundryId,
      name: `Owner ${slug}`,
      email: `owner-${slug}@example.test`,
      emailVerified: true,
      role: "owner",
    },
  });
  const service = await prisma.service.create({
    data: {
      laundryId,
      name: "Cuci Kering Setrika",
      unit: "kg",
      price: 7000,
      durationHours: 72,
    },
  });
  // Nomor sama di semua laundry: pelanggan yang sama boleh terdaftar di dua laundry.
  const customer = await prisma.customer.create({
    data: { laundryId, name: `Rina ${slug}`, phone: "6281234567890" },
  });
  const subscription = await prisma.subscription.create({
    data: {
      laundryId,
      planId,
      status: "trial",
      startsAt: new Date(),
      endsAt: new Date(Date.now() + 30 * 86_400_000),
    },
  });
  const order = await prisma.order.create({
    data: {
      laundryId,
      customerId: customer.id,
      createdById: owner.id,
      code: "FIXTURE-1", // di luar format asli supaya tidak bentrok dengan penghitung
      publicToken: slug.padEnd(12, "x"),
      subtotal: 24500,
      total: 24500,
      estimatedDoneAt: new Date(),
      items: {
        create: {
          serviceId: service.id,
          serviceName: service.name,
          unit: "kg",
          qty: "3.5",
          price: 7000,
          subtotal: 24500,
        },
      },
    },
    include: { items: true },
  });
  return { laundry, owner, service, customer, subscription, order };
}
