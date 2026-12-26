import { afterEach, expect, it, vi } from "vitest";
import { demoAccounts } from "@/server/demo-accounts";

afterEach(() => vi.unstubAllEnvs());

it("akun demo tidak pernah tampil di produksi", () => {
  vi.stubEnv("DEMO_LOGIN", "1");
  vi.stubEnv("DEMO_OWNER_EMAIL", "");
  expect(demoAccounts().map((a) => a.label)).toEqual([
    "Pemilik",
    "Kasir",
    "Admin",
  ]);
  vi.stubEnv("NODE_ENV", "production");
  expect(demoAccounts()).toEqual([]);
});

it("akun demo mati kecuali dinyalakan", () => {
  vi.stubEnv("DEMO_LOGIN", "");
  expect(demoAccounts()).toEqual([]);
});

it("akun sendiri dari .env menjadi pilihan keempat, dan tidak tampil di produksi", () => {
  vi.stubEnv("DEMO_LOGIN", "1");
  vi.stubEnv("DEMO_OWNER_EMAIL", "saya@example.test");
  expect(demoAccounts()).toHaveLength(4);
  expect(demoAccounts().at(-1)).toMatchObject({
    role: "owner",
    email: "saya@example.test",
  });
  vi.stubEnv("NODE_ENV", "production");
  expect(demoAccounts()).toEqual([]);
});
