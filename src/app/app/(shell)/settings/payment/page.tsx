import type { Metadata } from "next";
import { Section } from "@/components/app/section";
import { BankForm, ImageUpload } from "@/components/app/settings-forms";
import { SettingsShell } from "@/components/app/settings-shell";
import { getSettings } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Pembayaran" };

export default async function PaymentSettingsPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const settings = await getSettings(db, laundryId);
  return (
    <SettingsShell db={db} topic="payment">
      <Section
        isPageTitle
        title="Pembayaran"
        description="Tampil di nota dan halaman status pelanggan. Uang masuk langsung ke Anda, bukan lewat LaundryKu."
      >
        <ImageUpload kind="qris" label="QRIS" imageKey={settings.qrisPath} />
        <BankForm values={settings.bank} saveBar />
      </Section>
    </SettingsShell>
  );
}
