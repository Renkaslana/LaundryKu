import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import {
  BankForm,
  ImageUpload,
  ProfileForm,
  ReceiptForm,
} from "@/components/app/settings-forms";
import { Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { getSettings } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function SettingsPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const settings = await getSettings(db, laundryId);
  return (
    <>
      <PageHeader title="Pengaturan" />
      <div className="space-y-6">
        <Section title="Profil laundry">
          <ImageUpload kind="logo" label="Logo" imageKey={settings.logoPath} />
          <ProfileForm values={settings.profile} />
        </Section>
        <Section
          title="Pembayaran"
          description="Tampil di nota dan halaman status pelanggan. Uang masuk langsung ke Anda, bukan lewat LaundryKu."
        >
          <ImageUpload kind="qris" label="QRIS" imageKey={settings.qrisPath} />
          <BankForm values={settings.bank} />
        </Section>
        <Section title="Nota">
          <ReceiptForm values={settings.receipt} />
        </Section>
        <Section
          title="WhatsApp"
          description="Kabari pelanggan otomatis saat cucian diterima, selesai, dan lunas."
        >
          <Button asChild variant="outline">
            <Link href="/app/settings/whatsapp">Atur WhatsApp</Link>
          </Button>
        </Section>
      </div>
    </>
  );
}
