import type { getSettings } from "@/server/queries";
import { Section } from "./section";
import { ImageUpload, ProfileForm } from "./settings-forms";

/** Dipakai `/app/settings` (laptop) dan `/app/settings/profile`. */
export function ProfileSettings({
  settings: { logoPath, profile },
}: {
  settings: Awaited<ReturnType<typeof getSettings>>;
}) {
  return (
    <Section
      isPageTitle
      title="Profil usaha"
      description="Tampil di nota dan halaman status pelanggan."
    >
      <ImageUpload kind="logo" label="Logo" imageKey={logoPath} />
      <ProfileForm values={profile} saveBar />
    </Section>
  );
}
