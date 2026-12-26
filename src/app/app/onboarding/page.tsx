import type { Metadata } from "next";
import Link from "next/link";
import { PaymentStep, ProfileStep } from "@/components/app/onboarding-steps";
import { PageHeader } from "@/components/app/page-header";
import { ServicesManager } from "@/components/app/services-manager";
import { ImageUpload } from "@/components/app/settings-forms";
import { WhatsAppConnection } from "@/components/app/whatsapp-connection";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";
import { finishOnboarding } from "@/server/actions/settings";
import { getSettings, getWaDevice, listServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Siapkan laundry" };

const STEPS = ["Profil", "Layanan", "WhatsApp", "Pembayaran"];

export default async function OnboardingPage({
  searchParams,
}: PageProps<"/app/onboarding">) {
  const { db, laundryId } = await requireTenantPage("owner");
  const requested = Number((await searchParams).step);
  const step = [1, 2, 3, 4].includes(requested) ? requested : 1;
  const settings = await getSettings(db, laundryId);
  const services = step === 2 ? await listServices(db) : [];
  const device = step === 3 ? await getWaDevice(db) : null;

  return (
    <div className="isolate overflow-x-clip">
      <main className="mx-auto max-w-2xl px-4 py-6">
        <div className="band before:bg-band relative mb-8 before:absolute before:-inset-x-[100vw] before:-top-6 before:-bottom-4 before:-z-10">
          <div className="mb-6 flex items-center justify-between">
            <Wordmark inverted />
            <form action={finishOnboarding}>
              <Button type="submit" variant="ghost">
                Lewati dulu
              </Button>
            </form>
          </div>
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((label, i) => (
              <li
                key={label}
                aria-current={step === i + 1 ? "step" : undefined}
              >
                <Link
                  href={`/app/onboarding?step=${i + 1}`}
                  className={cn(
                    "block min-h-11 border-t-4 pt-2 text-xs font-medium sm:text-sm",
                    i < step
                      ? "border-white text-white"
                      : "text-band-muted border-white/30",
                  )}
                >
                  <span className="hidden sm:inline">{i + 1}. </span>
                  {label}
                </Link>
              </li>
            ))}
          </ol>
        </div>
        {step === 1 && (
          <>
            <PageHeader
              plain
              title="Profil laundry"
              description="Data ini tampil di nota pelanggan."
            />
            <ProfileStep values={settings.profile} />
          </>
        )}
        {step === 2 && (
          <>
            <ServicesManager services={services} canEdit nested />
            <Button
              asChild
              variant={services.length > 0 ? "default" : "outline"}
              className="mt-6 w-full sm:w-auto"
            >
              <Link href="/app/onboarding?step=3">Lanjut ke WhatsApp</Link>
            </Button>
          </>
        )}
        {step === 3 && (
          <>
            <PageHeader
              plain
              title="WhatsApp"
              description="Pelanggan dikabari otomatis dari nomor laundry Anda. Bisa diisi nanti di Pengaturan."
            />
            <WhatsAppConnection device={device} />
            <Button
              asChild
              variant={device?.status === "connected" ? "default" : "outline"}
              className="mt-6 w-full sm:w-auto"
            >
              <Link href="/app/onboarding?step=4">Lanjut ke pembayaran</Link>
            </Button>
          </>
        )}
        {step === 4 && (
          <>
            <PageHeader
              plain
              title="Pembayaran"
              description="Pelanggan membayar langsung ke QRIS atau rekening Anda. Bisa diisi nanti."
            />
            <div className="space-y-6">
              <ImageUpload
                kind="qris"
                label="QRIS"
                imageKey={settings.qrisPath}
              />
              <PaymentStep values={settings.bank} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
