import { AuthExperience } from "@/components/auth/auth-experience";
import { demoAccounts } from "@/server/demo-accounts";

/**
 * Kedua form hidup di layout, bukan di halamannya, supaya isiannya tidak hilang dan bisa beranimasi
 * saat pindah antara /masuk dan /daftar. Halamannya hanya memeriksa sesi dan mengisi pemberitahuan.
 */
export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AuthExperience demoAccounts={demoAccounts()} notice={children} />;
}
