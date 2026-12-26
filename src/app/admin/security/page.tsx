import type { Metadata } from "next";
import { TwoFactorSettings } from "@/components/admin/two-factor";
import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { requireAdminPage } from "@/server/admin";

export const metadata: Metadata = { title: "Keamanan akun" };

export default async function SecurityPage() {
  const { db, user } = await requireAdminPage();
  const { twoFactorEnabled } = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { twoFactorEnabled: true },
  });
  return (
    <>
      <PageHeader
        title="Keamanan akun"
        back={{ href: "/admin", label: "Ringkasan" }}
      />
      <Section
        title="Verifikasi dua langkah"
        description="Akun admin mengatur semua laundry. Dengan ini, orang yang tahu password Anda tetap tidak bisa masuk tanpa HP Anda."
      >
        <TwoFactorSettings enabled={twoFactorEnabled} />
      </Section>
    </>
  );
}
