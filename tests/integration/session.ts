import { expect, vi } from "vitest";
import { auth } from "@/server/auth";
import { prisma } from "@/server/prisma";

export const password = "rahasia-test-123";

const request = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({
  headers: async () => request.headers,
  cookies: async () => ({ set: () => {} }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

export function signOut() {
  request.headers = new Headers();
}

/** Alamat pengirim, supaya batas pendaftaran per IP tidak terbagi antar tes. */
export function fromIp(ip: string) {
  request.headers = new Headers({ "x-forwarded-for": ip });
}

export async function addCredential(userId: bigint) {
  await prisma.account.create({
    data: {
      userId,
      accountId: String(userId),
      providerId: "credential",
      password: await (await auth.$context).password.hash(password),
    },
  });
  await prisma.user.update({
    where: { id: userId },
    data: { emailVerified: true },
  });
}

export function trySignIn(identifier: string, pass = password) {
  return auth.api.signInEmail({
    body: { email: identifier, password: pass },
    asResponse: true,
  });
}

export async function signIn(identifier: string) {
  const res = await trySignIn(identifier);
  expect(res.status).toBe(200);
  request.headers = new Headers({
    cookie: res.headers.get("set-cookie")!.split(";")[0]!,
  });
}
