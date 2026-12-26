/** Password semua akun dari prisma/demo.ts. */
export const DEMO_PASSWORD = "coba-laundryku-1";

/**
 * Yang tampil di halaman masuk. Pemilik dan kasir ada di laundry Bersih Jaya. Untuk menguji keadaan
 * lain, ketik sendiri: tini@laundryku.test (masa coba) atau habis@laundryku.test (langganan habis).
 */
const ACCOUNTS = [
  {
    role: "owner",
    label: "Pemilik",
    note: "Semua menu dan laporan",
    email: "pemilik@laundryku.test",
  },
  {
    role: "cashier",
    label: "Kasir",
    note: "Order dan pembayaran",
    email: "kasir@laundryku.test",
  },
  {
    role: "super_admin",
    label: "Admin",
    note: "Kelola semua laundry",
    email: "admin@laundryku.test",
  },
] as const;

export type DemoAccount = (typeof ACCOUNTS)[number] & { password: string };

/** Untuk halaman masuk. Selalu kosong di produksi, walau DEMO_LOGIN ikut tersalin ke server. */
export function demoAccounts(): DemoAccount[] {
  if (process.env.NODE_ENV === "production" || process.env.DEMO_LOGIN !== "1") {
    return [];
  }
  return ACCOUNTS.map((a) => ({ ...a, password: DEMO_PASSWORD }));
}
