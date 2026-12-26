import "dotenv/config";
import { prisma } from "../src/server/prisma";

/** Jalan darurat: HP dan kode cadangan admin hilang. Hanya bisa dijalankan dari server. */
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error("Pakai: pnpm admin:reset-2fa email@contoh.id");
  const user = await prisma.user.findFirst({
    where: { email, role: "super_admin" },
    select: { id: true },
  });
  if (!user) throw new Error("Akun admin dengan email ini tidak ditemukan");
  await prisma.$transaction([
    prisma.twoFactor.deleteMany({ where: { userId: user.id } }),
    prisma.user.update({
      where: { id: user.id },
      data: { twoFactorEnabled: false },
    }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
  ]);
  console.log(
    "Verifikasi dua langkah dimatikan dan semua sesinya ditutup. Masuk dengan password, lalu aktifkan lagi.",
  );
}

main()
  .catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
