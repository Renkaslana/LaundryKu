import { afterEach, expect, it, vi } from "vitest";
import { demoAccounts } from "@/server/demo-accounts";

afterEach(() => vi.unstubAllEnvs());

it("akun demo tidak pernah tampil di produksi", () => {
  vi.stubEnv("DEMO_LOGIN", "1");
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
