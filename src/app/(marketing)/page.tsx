import type { Metadata } from "next";
import "@/components/marketing/marketing.css";
import { Closing, SiteFooter } from "@/components/marketing/closing";
import { navItems, TESTIMONIALS } from "@/components/marketing/content";
import { Faq } from "@/components/marketing/faq";
import { Features } from "@/components/marketing/features";
import { Hero } from "@/components/marketing/hero";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { MarketingMotion } from "@/components/marketing/motion";
import { Navbar } from "@/components/marketing/navbar";
import { MaskedLines } from "@/components/marketing/parts";
import { Pricing } from "@/components/marketing/pricing";
import { Problem } from "@/components/marketing/problem";
import { Testimonials } from "@/components/marketing/testimonials";
import { supportUrl } from "@/server/billing";
import { publicPlans } from "@/server/public-plans";

// Harga dan nomor kontak dibaca saat halaman dibuka, jadi perubahan admin langsung tampil.
export const dynamic = "force-dynamic";

const description =
  "Satu aplikasi untuk transaksi, pencatatan keuangan, dan operasional laundry. Bisa diakses lewat browser, di HP maupun laptop. Gratis 30 hari.";

export const metadata: Metadata = {
  title: { absolute: "LaundryKu, aplikasi kasir laundry kiloan" },
  description,
  openGraph: {
    title: "Kelola Laundry Kiloan Tanpa Ribet.",
    description,
    locale: "id_ID",
    type: "website",
    siteName: "LaundryKu",
  },
};

export default async function HomePage() {
  const plans = await publicPlans();
  const items = navItems();
  return (
    <div className="mkt">
      <Navbar items={items} />
      <main>
        <Hero />
        <Problem />
        <Features />
        <HowItWorks />
        <Pricing plans={plans} />
        <Testimonials items={TESTIMONIALS} />
        <Faq
          heading={
            <MaskedLines lines={["Pertanyaan yang", "Sering Ditanyakan"]} />
          }
        />
        <Closing />
      </main>
      <SiteFooter items={items} support={supportUrl()} />
      <MarketingMotion />
    </div>
  );
}
