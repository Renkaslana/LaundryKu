import "dotenv/config";
import { prisma } from "../src/server/prisma";

/** Buat akun admin LaundryKu tanpa password; password dibuat lewat "Lupa password?". */
async function main() {
  const [email, ...name] = process.argv.slice(2);
  if (!email?.includes("@") || name.length === 0) {
    throw new Error('Pakai: pnpm admin:create email@contoh.id "Nama Admin"');
  }
  await prisma.user.create({
    data: {
      email: email.trim().toLowerCase(),
      name: name.join(" "),
      role: "super_admin",
      emailVerified: true,
    },
  });
  console.log(
    'Akun admin dibuat. Buka halaman masuk, pilih "Lupa password?", lalu buat password dari tautan di email.',
  );
}

main()
  .catch((error: Error) => {
    console.error(
      "code" in error && error.code === "P2002"
        ? "Email ini sudah terdaftar"
        : error.message,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
