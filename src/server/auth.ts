import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { headers } from "next/headers";
import { cache } from "react";
import type { UserRole } from "@/generated/prisma/enums";
import { normalizePhone } from "@/lib/phone";
import { sendEmail } from "./email";
import { prisma } from "./prisma";
import { startTrial } from "./trial";

export const auth = betterAuth({
  appName: "LaundryKu",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Akun hanya dibuat lewat registerLaundry(), yang sekaligus membuat laundry dan trial.
    disableSignUp: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: ({ user, url }) =>
      sendEmail({
        to: user.email,
        subject: "Atur ulang password LaundryKu",
        text: `Halo ${user.name},\n\nBuka tautan ini untuk membuat password baru (berlaku 1 jam):\n${url}\n\nAbaikan email ini jika Anda tidak memintanya.`,
      }),
  },
  emailVerification: {
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    afterEmailVerification: ({ id }) => startTrial(BigInt(id)),
    sendVerificationEmail: ({ user, url }) =>
      sendEmail({
        to: user.email,
        subject: "Verifikasi email LaundryKu",
        text: `Halo ${user.name},\n\nBuka tautan ini untuk mengaktifkan akun Anda (berlaku 1 jam):\n${url}`,
      }),
  },
  hooks: {
    // Login dengan no. WA (F1.2): ubah nomor menjadi email sebelum diproses. Lewat hook, bukan
    // server action, supaya tetap melewati rate limit Better Auth.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const phone = normalizePhone(String(ctx.body?.email ?? ""));
      if (!phone) return;
      const user = await prisma.user.findUnique({
        where: { phone },
        select: { email: true },
      });
      // Nomor tak dikenal diteruskan sebagai email yang pasti tidak ada, agar jawabannya sama.
      const email = user?.email ?? "tidak-ada@laundryku.invalid";
      return { context: { ...ctx, body: { ...ctx.body, email } } };
    }),
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.update({
            where: { id: BigInt(session.userId) },
            data: { lastLoginAt: new Date() },
            select: { isActive: true },
          });
          if (!user.isActive) {
            throw new APIError("FORBIDDEN", {
              code: "USER_INACTIVE",
              message: "Akun dinonaktifkan",
            });
          }
        },
      },
    },
  },
  advanced: { database: { generateId: "serial" } },
  // F1.6: 5 percobaan login per menit.
  rateLimit: {
    customRules: { "/sign-in/email": { window: 60, max: 5 } },
  },
  plugins: [
    // Aplikasi autentikator untuk akun admin; dipasang dari /admin/security.
    twoFactor({ issuer: "LaundryKu" }),
    nextCookies(), // harus plugin terakhir
  ],
});

export class AuthError extends Error {
  override name = "AuthError";
  constructor(readonly code: "UNAUTHENTICATED" | "FORBIDDEN" | "SUSPENDED") {
    super(code);
  }
}

/**
 * User dari sesi aktif, atau null. Role, laundryId, dan isActive selalu dibaca dari database,
 * jadi menonaktifkan kasir langsung berlaku walau sesinya masih ada.
 */
export const getSession = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: BigInt(session.user.id) },
    select: {
      id: true,
      laundryId: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      laundry: { select: { status: true, deletedAt: true } },
    },
  });
  return user?.isActive ? user : null;
});

/** Wajib dipanggil di setiap server action/route yang dilindungi. */
export async function requireRole(...roles: [UserRole, ...UserRole[]]) {
  const user = await getSession();
  if (!user) throw new AuthError("UNAUTHENTICATED");
  if (!roles.includes(user.role)) throw new AuthError("FORBIDDEN");
  return user;
}
