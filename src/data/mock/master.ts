import type {
  Customer,
  Laundry,
  Plan,
  Service,
  Subscription,
  User,
} from "@/types";

/** Semua nama, nomor, dan rekening di folder ini karangan. */
const LAUNDRY_ID = "1";
const DAY = 86_400_000;

export const mockLaundry = (now: Date): Laundry => ({
  id: LAUNDRY_ID,
  name: "Bersih Jaya Laundry",
  slug: "bersih-jaya",
  ownerName: "Sari Wulandari",
  phone: "6281200000001",
  email: "pemilik@contoh.test",
  address: "Jl. Contoh No. 10, Tegal",
  openingHours: "07.00-21.00",
  logoPath: null,
  qrisPath: null,
  bankName: "Bank Contoh",
  bankAccountName: "Sari Wulandari",
  bankAccountNumber: "0000000000",
  invoicePrefix: "LD",
  weightRounding: "0.1",
  receiptFooter: "Cucian lebih dari 30 hari bukan tanggung jawab kami.",
  status: "active",
  createdAt: new Date(now.getTime() - 90 * DAY),
});

export const mockUsers = (now: Date): User[] =>
  (
    [
      ["1", "Sari Wulandari", "owner"],
      ["2", "Dimas Prasetyo", "cashier"],
      ["3", "Lina Kartika", "cashier"],
    ] as const
  ).map(([id, name, role]) => ({
    id,
    laundryId: LAUNDRY_ID,
    name,
    email: `akun${id}@contoh.test`,
    phone: `628120000010${id}`,
    role,
    isActive: true,
    lastLoginAt: now,
  }));

export const mockPlans: Plan[] = [
  {
    id: "1",
    code: "basic",
    name: "Basic",
    priceMonthly: 50_000,
    features: { fullReports: false, export: false, autoReminders: false },
    maxCashiers: 2,
    isActive: true,
  },
  {
    id: "2",
    code: "pro",
    name: "Pro",
    priceMonthly: 100_000,
    features: { fullReports: true, export: true, autoReminders: true },
    maxCashiers: null,
    isActive: true,
  },
];

export const mockSubscription = (now: Date): Subscription => ({
  id: "1",
  laundryId: LAUNDRY_ID,
  planId: "2",
  status: "active",
  startsAt: new Date(now.getTime() - 10 * DAY),
  endsAt: new Date(now.getTime() + 20 * DAY),
  trialEndsAt: null,
});

export const mockServices: Service[] = (
  [
    ["Cuci Kering Setrika", "kg", 7_000, 72, "2"],
    ["Cuci Kering Lipat", "kg", 5_000, 48, "2"],
    ["Ekspres 1 Hari", "kg", 12_000, 24, "2"],
    ["Bed Cover", "pcs", 25_000, 72, "1"],
    ["Cuci Sepatu", "pair", 30_000, 72, "1"],
  ] as const
).map(([name, unit, price, durationHours, minQty], i) => ({
  id: String(i + 1),
  laundryId: LAUNDRY_ID,
  name,
  unit,
  price,
  durationHours,
  minQty,
  isActive: true,
  sortOrder: i + 1,
}));

export const mockCustomers = (now: Date): Customer[] =>
  [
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
    "Fitri Handayani",
    "Joko Susilo",
    "Wulan Sari",
    "Rizky Ramadhan",
    "Indah Permata",
    "Andi Setiawan",
    "Tri Utami",
    "Slamet Riyadi",
  ].map((name, i) => ({
    id: String(i + 1),
    laundryId: LAUNDRY_ID,
    name,
    phone: `6281200002${String(i + 1).padStart(3, "0")}`,
    address: i % 3 === 0 ? `Kos Contoh kamar ${i + 1}, Tegal` : null,
    notes: i === 4 ? "Minta parfum lembut" : null,
    waOptOut: i === 9,
    createdAt: new Date(now.getTime() - (60 - i) * DAY),
  }));
