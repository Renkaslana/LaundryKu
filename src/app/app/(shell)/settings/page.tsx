import type { Metadata } from "next";
import { ProfileSettings } from "@/components/app/profile-settings";
import { SettingsShell } from "@/components/app/settings-shell";
import { getSettings } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function ProfileIndexSettingsPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const settings = await getSettings(db, laundryId);
  return (
    <SettingsShell db={db} topic="profile" isIndex>
      <ProfileSettings settings={settings} />
    </SettingsShell>
  );
}
