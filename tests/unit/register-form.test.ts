import { expect, it } from "vitest";
import { registerFormSchema } from "@/lib/schemas";

const valid = {
  ownerName: "Sari",
  laundryName: "Bersih Jaya",
  email: "sari@contoh.test",
  phone: "0812 3456 7890",
  password: "rahasia-123",
  confirmPassword: "rahasia-123",
  agree: true,
};
const failed = (change: object) =>
  registerFormSchema
    .safeParse({ ...valid, ...change })
    .error?.issues.map((issue) => issue.path[0]);

it("pendaftaran butuh password yang sama dan persetujuan", () => {
  expect(registerFormSchema.safeParse(valid).success).toBe(true);
  expect(failed({ confirmPassword: "beda-12345" })).toEqual([
    "confirmPassword",
  ]);
  expect(failed({ agree: false })).toEqual(["agree"]);
});

it("password yang tidak sama tetap ditandai walau isian lain salah", () => {
  expect(failed({ email: "x", confirmPassword: "beda-12345" })).toEqual([
    "email",
    "confirmPassword",
  ]);
});
