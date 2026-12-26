import type { Metadata } from "next";
import Link from "next/link";
import { PaymentStep, ProfileStep } from "@/components/app/onboarding-steps";
import { PageTitle } from "@/components/app/page-header";
import { ServicesManager } from "@/components/app/services-manager";
import { ImageUpload } from "@/components/app/settings-forms";
import { UnsavedGuard } from "@/components/app/unsaved";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";
import { finishOnboarding } from "@/server/actions/settings";
import { getSettings, listServices } from "@/server/queries";
import { requireTenantPage } from "@/server/tenant";

export const metadata: Metadata = { title: "Siapkan laundry" };

/** WhatsApp otomatis tidak di sini: pesan bisa dikirim sendiri tanpa memasang apa pun. */
const STEPS = ["Profil", "Layanan", "Pembayaran"];

export default async function OnboardingPage({
  searchParams,
}: PageProps<"/app/onboarding">) {
  const { db, laundryId } = await requireTenantPage("owner");
  const requested = Number((await searchParams).step);
  const step = [1, 2, 3].includes(requested) ? requested : 1;
  const settings = await getSettings(db, laundryId);
  const services = step === 2 ? await listServices(db) : [];

  return (
    <div className="app-theme">
      <header className="bg-card border-b">
        <div className="mx-auto max-w-2xl px-4">
          <div className="flex h-15 items-center justify-between">
            <Wordmark />
            <form action={finishOnboarding}>
              <Button type="submit" variant="ghost">
                Lewati dulu
              </Button>
            </form>
          </div>
          <ol className="grid grid-cols-3 gap-2">
            {STEPS.map((label, i) => (
              <li
                key={label}
                aria-current={step === i + 1 ? "step" : undefined}
              >
                <Link
                  href={`/app/onboarding?step=${i + 1}`}
                  className={cn(
                    "block min-h-11 border-t-4 py-2 text-xs font-semibold sm:text-sm",
                    i < step
                      ? "border-primary text-primary-strong"
                      : "text-muted-foreground",
                  )}
                >
                  <span className="hidden sm:inline">{i + 1}. </span>
                  {label}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">
        {step === 1 && (
          <>
            <PageTitle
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
              <Link href="/app/onboarding?step=3">Lanjut ke pembayaran</Link>
            </Button>
          </>
        )}
        {step === 3 && (
          <>
            <PageTitle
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
      <UnsavedGuard />
    </div>
  );
}
