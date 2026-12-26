import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import sharp from "sharp";
import type { OrderStatus } from "../src/generated/prisma/enums";
import { STATUS_FLOW } from "../src/lib/order-status";
import { DEMO_PASSWORD } from "../src/server/demo-accounts";
import { createPublicToken, invoicePeriod } from "../src/server/orders";
import { prisma } from "../src/server/prisma";
import { sealToken } from "../src/server/services/whatsapp/device";
import { saveImage } from "../src/server/storage";

/**
 * Data contoh untuk mencoba di laptop. Hanya berjalan di localhost dan hanya jika belum ada laundry.
 * Akun dan password-nya ada di src/server/demo-accounts.ts.
 */
const DAY = 86_400_000;
const HOUR = 3_600_000;
const now = Date.now();
const at = (days: number) => new Date(now + days * DAY);

/** Acak tetapi selalu sama, supaya data contoh tidak berubah-ubah. */
let state = 7;
function random(max: number) {
  state = (state * 48271) % 2147483647;
  return state % max;
}
const pick = <T>(list: readonly T[]) => list[random(list.length)]!;

const SERVICES = [
  ["Cuci Kering Setrika", "kg", 7000, 48],
  ["Cuci Kering Lipat", "kg", 5000, 24],
  ["Setrika Saja", "kg", 4500, 24],
  ["Kilat 6 Jam", "kg", 12000, 6],
  ["Bed Cover", "pcs", 25000, 72],
  ["Sepatu", "pair", 30000, 72],
] as const;
const CUSTOMERS = [
  "Rina Marlina",
  "Budi Santoso",
  "Siti Aminah",
  "Agus Pratama",
  "Dewi Lestari",
  "Hendra Wijaya",
  "Nur Hidayah",
  "Yusuf Maulana",
  "Maria Kristina",
  "Eko Saputro",
  "Putri Ayu",
  "Bambang Irawan",
];

let password: string;
async function addUser(data: {
  laundryId?: bigint;
  name: string;
  email: string;
  phone?: string;
  role: "super_admin" | "owner" | "cashier";
}) {
  const user = await prisma.user.create({
    data: { ...data, emailVerified: true },
  });
  await prisma.account.create({
    data: {
      userId: user.id,
      accountId: String(user.id),
      providerId: "credential",
      password,
    },
  });
  return user;
}

async function addLaundry(options: {
  name: string;
  owner: string;
  email: string;
  phone: string;
  planId: bigint;
  status: "trial" | "active";
  endsInDays: number;
}) {
  const { name, owner, email, phone, planId, status, endsInDays } = options;
  const laundry = await prisma.laundry.create({
    data: {
      name,
      slug: email.split("@")[0]!,
      ownerName: owner,
      phone,
      email,
      address: "Jl. Contoh No. 1, Bandung",
      openingHours: "07.00 sampai 21.00",
      onboardedAt: at(-60),
      createdAt: at(-60),
      receiptFooter: "Terima kasih sudah mencuci di sini.",
      bankName: "Bank Contoh",
      bankAccountName: owner,
      bankAccountNumber: "0000000000",
    },
  });
  const user = await addUser({
    laundryId: laundry.id,
    name: owner,
    email,
    phone,
    role: "owner",
  });
  const subscription = await prisma.subscription.create({
    data: {
      laundryId: laundry.id,
      planId,
      status,
      startsAt: at(-60),
      endsAt: at(endsInDays),
    },
  });
  await prisma.service.createMany({
    data: SERVICES.map(([name, unit, price, durationHours], sortOrder) => ({
      laundryId: laundry.id,
      name,
      unit,
      price,
      durationHours,
      sortOrder,
    })),
  });
  await prisma.customer.createMany({
    data: CUSTOMERS.map((name, i) => ({
      laundryId: laundry.id,
      name,
      phone: `6281200000${String(100 + i)}`,
    })),
  });
  return { laundry, user, subscription };
}

/** Order yang tersebar dari `days` hari lalu sampai hari ini. */
async function addOrders(
  laundryId: bigint,
  staff: bigint[],
  count: number,
  days: number,
) {
  const [services, customers] = await Promise.all([
    prisma.service.findMany({ where: { laundryId } }),
    prisma.customer.findMany({ where: { laundryId } }),
  ]);
  let period = "";
  let sequence = 0;
  for (let i = 0; i < count; i++) {
    // Dari yang paling lama, supaya nomor notanya urut.
    const age = ((count - 1 - i) / count) * days * DAY + (20 + i) * 60_000;
    const createdAt = new Date(now - age);
    if (invoicePeriod(createdAt) !== period) {
      period = invoicePeriod(createdAt);
      sequence = 0;
    }
    sequence++;
    const service = pick(services);
    const qty = service.unit === "kg" ? (20 + random(60)) / 10 : 1 + random(2);
    const total = Math.round(qty * Number(service.price));
    const readyAt = createdAt.getTime() + service.durationHours * HOUR;
    const daysOld = age / DAY;
    let step: number;
    if (daysOld > 6) step = 4;
    else if (daysOld > 2) step = random(3) === 0 ? 3 : 4;
    else step = random(4);
    // Setiap order ke-23 dibatalkan.
    const isCancelled = i % 23 === 11;
    const status: OrderStatus = isCancelled ? "cancelled" : STATUS_FLOW[step]!;
    const path: OrderStatus[] = isCancelled
      ? ["received", "cancelled"]
      : STATUS_FLOW.slice(0, step + 1);
    const span = Math.min(readyAt, now) - createdAt.getTime();
    const times = path.map(
      (_, n) =>
        new Date(createdAt.getTime() + (span * n) / Math.max(1, path.length)),
    );
    const isPaid = !isCancelled && (step === 4 || random(3) === 0);
    const staffId = pick(staff);
    const method = pick(["cash", "cash", "transfer", "qris"] as const);
    await prisma.order.create({
      data: {
        laundryId,
        customerId: pick(customers).id,
        createdById: staffId,
        code: `LD-${period}-${String(sequence).padStart(4, "0")}`,
        publicToken: createPublicToken(),
        status,
        paymentStatus: isPaid ? "paid" : "unpaid",
        subtotal: total,
        total,
        paidAmount: isPaid ? total : 0,
        createdAt,
        estimatedDoneAt: new Date(readyAt),
        doneAt: !isCancelled && step >= 3 ? times[3] : null,
        pickedUpAt: !isCancelled && step === 4 ? times[4] : null,
        cancelledAt: isCancelled ? times[1] : null,
        cancelReason: isCancelled ? "Pelanggan tidak jadi" : null,
        items: {
          create: {
            serviceId: service.id,
            serviceName: service.name,
            unit: service.unit,
            qty,
            price: service.price,
            subtotal: total,
          },
        },
        statusLogs: {
          create: path.map((toStatus, n) => ({
            fromStatus: path[n - 1] ?? null,
            toStatus,
            changedById: staffId,
            createdAt: times[n]!,
          })),
        },
        ...(isPaid && {
          payments: {
            create: {
              amount: total,
              method,
              receivedById: staffId,
              paidAt: step === 4 ? times[4]! : createdAt,
            },
          },
        }),
      },
    });
  }
  // Order berikutnya melanjutkan nomor terakhir.
  await prisma.laundry.update({
    where: { id: laundryId },
    data: { invoicePeriod: period, invoiceSequence: sequence },
  });
}

async function main() {
  const host = new URL(process.env.DATABASE_URL ?? "").hostname;
  if (!["localhost", "127.0.0.1"].includes(host)) {
    throw new Error("Data contoh hanya boleh diisi ke database di localhost");
  }
  if ((await prisma.laundry.count()) > 0) {
    console.log("Data sudah ada, data contoh tidak ditambahkan");
    return;
  }
  console.log("Mengisi data contoh...");
  password = await hashPassword(DEMO_PASSWORD);
  const plan = (code: string) =>
    prisma.plan.findUniqueOrThrow({ where: { code } });
  const [basic, pro] = await Promise.all([plan("basic"), plan("pro")]);
  const admin = await addUser({
    name: "Admin LaundryKu",
    email: "admin@laundryku.test",
    role: "super_admin",
  });

  const main = await addLaundry({
    name: "Bersih Jaya Laundry",
    owner: "Sari Wulandari",
    email: "pemilik@laundryku.test",
    phone: "6281200000001",
    planId: pro.id,
    status: "active",
    endsInDays: 20,
  });
  const cashiers = [
    await addUser({
      laundryId: main.laundry.id,
      name: "Dimas",
      email: "kasir@laundryku.test",
      phone: "6281200000002",
      role: "cashier",
    }),
    await addUser({
      laundryId: main.laundry.id,
      name: "Lina",
      email: "lina@laundryku.test",
      phone: "6281200000003",
      role: "cashier",
    }),
  ];
  await addOrders(
    main.laundry.id,
    [main.user.id, ...cashiers.map((c) => c.id)],
    90,
    45,
  );
  if (process.env.WHATSAPP_GATEWAY === "fake") {
    await prisma.waDevice.create({
      data: {
        laundryId: main.laundry.id,
        provider: "fonnte",
        deviceToken: sealToken("token-simulasi", main.laundry.id),
        phone: main.laundry.phone,
        status: "connected",
        lastCheckedAt: new Date(),
      },
    });
  }

  const trial = await addLaundry({
    name: "Laundry Bu Tini",
    owner: "Tini Suhartini",
    email: "tini@laundryku.test",
    phone: "6281200000011",
    planId: pro.id,
    status: "trial",
    endsInDays: 5,
  });
  await addOrders(trial.laundry.id, [trial.user.id], 12, 10);

  const expired = await addLaundry({
    name: "Kinclong Express",
    owner: "Joko Susilo",
    email: "habis@laundryku.test",
    phone: "6281200000021",
    planId: basic.id,
    status: "active",
    endsInDays: -8,
  });
  await addOrders(expired.laundry.id, [expired.user.id], 25, 40);

  for (const { laundry, subscription } of [main, expired]) {
    const isMain = laundry.id === main.laundry.id;
    await prisma.subscriptionPayment.create({
      data: {
        laundryId: laundry.id,
        subscriptionId: subscription.id,
        planId: isMain ? pro.id : basic.id,
        amount: isMain ? 100_000 : 50_000,
        months: 1,
        method: "transfer",
        status: "approved",
        reviewedById: admin.id,
        createdAt: at(-38),
        reviewedAt: at(-38),
      },
    });
  }
  // Satu bukti menunggu, supaya panel admin langsung bisa dicoba.
  const image = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><rect width="480" height="640" fill="#f3f6f8"/><text x="240" y="280" font-family="Arial" font-size="34" text-anchor="middle" fill="#334">CONTOH BUKTI</text><text x="240" y="340" font-family="Arial" font-size="30" text-anchor="middle" fill="#334">Rp50.000</text></svg>`,
    ),
  )
    .png()
    .toBuffer();
  await prisma.subscriptionPayment.create({
    data: {
      laundryId: expired.laundry.id,
      subscriptionId: expired.subscription.id,
      planId: basic.id,
      amount: 50_000,
      months: 1,
      method: "transfer",
      proofPath: await saveImage(
        new File([new Uint8Array(image)], "contoh.png"),
        { isPrivate: true },
      ),
    },
  });
  console.log("Data contoh siap. Pilih akun demo di halaman masuk");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
