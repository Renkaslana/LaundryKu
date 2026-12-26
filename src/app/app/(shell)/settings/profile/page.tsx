import type { Metadata } from "next";
import { ProfileSettings } from "@/components/app/profile-settings";
import { SettingsShell } from "@/components/app/settings-shell";
import { getSettings } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Profil usaha" };

export default async function ProfileSettingsPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const settings = await getSettings(db, laundryId);
  return (
    <SettingsShell db={db} topic="profile">
      <ProfileSettings settings={settings} />
    </SettingsShell>
  );
}
