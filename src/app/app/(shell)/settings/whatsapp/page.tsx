import type { Metadata } from "next";
import { NotificationList } from "@/components/app/notification-list";
import { Section } from "@/components/app/section";
import { SettingsShell } from "@/components/app/settings-shell";
import { TemplateCard } from "@/components/app/template-card";
import { WhatsAppConnection } from "@/components/app/whatsapp-connection";
import { EmptyState } from "@/components/ui/empty-state";
import { TabNav } from "@/components/ui/tab-nav";
import {
  getSettings,
  getWaDevice,
  listNotifications,
  listTemplates,
} from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "WhatsApp" };

const PATH = "/app/settings/whatsapp";

export default async function WhatsAppPage({
  searchParams,
}: PageProps<"/app/settings/whatsapp">) {
  const { db, laundryId } = await requireTenantPage("owner");
  const isHistory = (await searchParams).tab === "history";
  return (
    <SettingsShell db={db} topic="whatsapp">
      <TabNav
        label="WhatsApp"
        items={[
          { href: PATH, label: "Sambungan dan pesan", active: !isHistory },
          { href: `${PATH}?tab=history`, label: "Riwayat", active: isHistory },
        ]}
      />
      {isHistory ? (
        <History db={db} />
      ) : (
        <Messages db={db} laundryId={laundryId} />
      )}
    </SettingsShell>
  );
}

type Tenant = Awaited<ReturnType<typeof requireTenantPage>>;

async function Messages({ db, laundryId }: Pick<Tenant, "db" | "laundryId">) {
  const [device, templates, { profile }] = await Promise.all([
    getWaDevice(db),
    listTemplates(db),
    getSettings(db, laundryId),
  ]);
  return (
    <>
      <Section
        title="Kirim otomatis (opsional)"
        description={
          device
            ? "Pesan ke pelanggan dikirim sendiri dari nomor laundry Anda."
            : 'Tanpa ini, tekan "Kabari pelanggan" di order: WhatsApp terbuka dengan pesan yang sudah terisi, Anda tinggal menekan kirim. Untuk kirim otomatis, pasang akun Fonnte.'
        }
      >
        <WhatsAppConnection device={device} />
      </Section>
      <Section
        title="Isi pesan"
        description="Dipakai untuk kirim sendiri maupun otomatis. Tekan judul pesan untuk melihat contoh dan mengubahnya."
      >
        <div className="-mb-4 divide-y border-t sm:-mb-6">
          {templates.map(({ event, ...values }) => (
            <TemplateCard
              key={event}
              event={event}
              values={values}
              laundry={profile}
            />
          ))}
        </div>
      </Section>
    </>
  );
}

async function History({ db }: Pick<Tenant, "db">) {
  const notifications = await listNotifications(db);
  if (notifications.length === 0) {
    return (
      <EmptyState title="Belum ada pesan">
        Pesan pertama terkirim saat Anda membuat order.
      </EmptyState>
    );
  }
  return (
    <Section title="Pesan terakhir">
      <NotificationList rows={notifications} showOrder />
    </Section>
  );
}
