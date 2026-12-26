import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ plugins: [twoFactorClient()] });

/** Pesan untuk kegagalan verifikasi dua langkah, di halaman masuk dan pengaturannya. */
export function twoFactorError({
  code,
  status,
}: {
  code?: string;
  status: number;
}) {
  switch (code) {
    case "INVALID_PASSWORD":
      return "Password salah";
    case "INVALID_CODE":
      return "Kode salah atau sudah berganti. Masukkan kode yang sedang tampil.";
    case "INVALID_BACKUP_CODE":
      return "Kode cadangan salah atau sudah pernah dipakai.";
    case "INVALID_TWO_FACTOR_COOKIE":
    case "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE":
      return "Waktunya habis atau terlalu banyak percobaan. Masuk lagi dari awal.";
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return "Terlalu banyak kode salah. Akun dikunci 15 menit.";
  }
  return status === 429
    ? "Terlalu cepat. Tunggu 10 detik lalu coba lagi."
    : "Terjadi gangguan, silakan coba lagi.";
}
