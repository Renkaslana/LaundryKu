/** Akun dari prisma/demo.ts. Semuanya memakai DEMO_PASSWORD. */
export const DEMO_PASSWORD = "coba-laundryku-1";

const ACCOUNTS = [
  {
    label: "Pemilik",
    note: "Bersih Jaya, paket Pro",
    email: "pemilik@laundryku.test",
  },
  { label: "Kasir", note: "Bersih Jaya", email: "kasir@laundryku.test" },
  {
    label: "Pemilik, masa coba",
    note: "Tinggal beberapa hari",
    email: "tini@laundryku.test",
  },
  {
    label: "Pemilik, langganan habis",
    note: "Hanya bisa melihat",
    email: "habis@laundryku.test",
  },
  {
    label: "Admin LaundryKu",
    note: "Panel admin",
    email: "admin@laundryku.test",
  },
];

export type DemoAccount = (typeof ACCOUNTS)[number] & { password: string };

/** Untuk halaman masuk. Selalu kosong di produksi, walau DEMO_LOGIN ikut tersalin ke server. */
export function demoAccounts(): DemoAccount[] {
  if (process.env.NODE_ENV === "production" || process.env.DEMO_LOGIN !== "1") {
    return [];
  }
  return ACCOUNTS.map((a) => ({ ...a, password: DEMO_PASSWORD }));
}
