import type { Metadata } from "next";
import { ReceiptForm } from "@/components/app/receipt-form";
import { SettingsShell } from "@/components/app/settings-shell";
import { getSettings } from "@/server/queries";
import { qrSvgUrl, statusUrl } from "@/server/receipt";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Nota" };

export default async function ReceiptSettingsPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const settings = await getSettings(db, laundryId);
  return (
    <SettingsShell db={db} topic="receipt">
      <ReceiptForm
        values={settings.receipt}
        laundry={settings.profile}
        qr={await qrSvgUrl(statusUrl("contoh"))}
      />
    </SettingsShell>
  );
}
