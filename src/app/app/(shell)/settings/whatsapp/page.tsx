import type { Metadata } from "next";
import { NotificationList } from "@/components/app/notification-list";
import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { TemplateCard } from "@/components/app/template-card";
import { WhatsAppConnection } from "@/components/app/whatsapp-connection";
import {
  getSettings,
  getWaDevice,
  listNotifications,
  listTemplates,
} from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "WhatsApp" };

export default async function WhatsAppPage() {
  const { db, laundryId } = await requireTenantPage("owner");
  const [device, templates, notifications, { profile }] = await Promise.all([
    getWaDevice(db),
    listTemplates(db),
    listNotifications(db),
    getSettings(db, laundryId),
  ]);
  return (
    <>
      <PageHeader
        title="WhatsApp"
        description="Pesan otomatis ke pelanggan dari nomor laundry Anda."
      />
      <div className="space-y-6">
        <Section title="Sambungan">
          <WhatsAppConnection device={device} />
        </Section>
        <Section
          title="Isi pesan"
          description="Contoh di bawah memakai data karangan. Pesan asli diisi dari order pelanggan."
        >
          <div className="divide-y">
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
        <Section title="Pesan terakhir">
          {notifications.length > 0 ? (
            <NotificationList rows={notifications} showOrder />
          ) : (
            <p className="text-muted-foreground">
              Belum ada pesan. Pesan pertama terkirim saat Anda membuat order.
            </p>
          )}
        </Section>
      </div>
    </>
  );
}
