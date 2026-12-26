import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import "@/components/marketing/marketing.css";
import dashboardImage from "@/components/marketing/images/dasbor.webp";
import orderImage from "@/components/marketing/images/hitung.webp";
import reportImage from "@/components/marketing/images/laporan.webp";
import receiptImage from "@/components/marketing/images/nota.webp";
import debtImage from "@/components/marketing/images/piutang.webp";
import statusImage from "@/components/marketing/images/status.webp";
import { LeakCalculator } from "@/components/marketing/leak-calculator";
import { MarketingMotion } from "@/components/marketing/motion";
import { Nota } from "@/components/marketing/nota";
import { OrderSteps } from "@/components/marketing/order-steps";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { formatRupiah } from "@/lib/format";
import { paidMonths, subscriptionPrice } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { supportUrl } from "@/server/billing";
import { publicPlans } from "@/server/public-plans";

// Harga dan nomor kontak dibaca saat halaman dibuka, jadi perubahan admin langsung tampil.
export const dynamic = "force-dynamic";

const description =
  "Aplikasi kasir untuk laundry kiloan. Order, nota, pembayaran, dan kabar WhatsApp ke pelanggan tercatat di satu tempat. Gratis 30 hari.";

export const metadata: Metadata = {
  title: { absolute: "LaundryKu, aplikasi kasir laundry kiloan" },
  description,
  openGraph: {
    title: "Laundry rapi, uang tidak bocor.",
    description,
    locale: "id_ID",
    type: "website",
    siteName: "LaundryKu",
  },
};

const NAV = [
  ["#cara-kerja", "Cara kerja"],
  ["#fitur", "Fitur"],
  ["#harga", "Harga"],
  ["#tanya-jawab", "Tanya jawab"],
] as const;

export default async function HomePage() {
  const plans = await publicPlans();
  const support = supportUrl();
  const cheapest = plans[0];
  return (
    <>
      <main className="mkt overflow-x-clip">
        <Hero />
        <Problem />
        <OrderSteps />
        <Features />
        <Comparison />
        {cheapest && (
          <section className="bg-foreground mkt-x mkt-y text-white">
            <LeakCalculator
              planName={`Paket ${cheapest.name}`}
              planPrice={cheapest.priceMonthly}
            />
          </section>
        )}
        <Pricing plans={plans} />
        <Faq />
      </main>
      <Closing support={support} />
      <MarketingMotion />
    </>
  );
}

function TryButton({ className }: { className?: string }) {
  return (
    <Button
      asChild
      className={cn("mkt-tap h-14 rounded-full px-8 text-lg", className)}
    >
      <Link href="/daftar" prefetch={false}>
        Coba gratis 30 hari
      </Link>
    </Button>
  );
}

function Hero() {
  return (
    <div data-hero className="grid lg:min-h-svh lg:grid-cols-2">
      <div className="mkt-x flex flex-col justify-between gap-14 pb-14 lg:pb-16">
        <header className="flex h-20 items-center justify-between gap-4">
          <Wordmark />
          <Link
            href="/masuk"
            prefetch={false}
            className="mkt-link flex h-11 items-center font-medium lg:hidden"
          >
            Masuk
          </Link>
          <nav aria-label="Utama" className="hidden gap-6 lg:flex">
            {NAV.slice(0, 3).map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="mkt-link flex h-11 items-center font-medium"
              >
                {label}
              </a>
            ))}
          </nav>
        </header>
        <div>
          <h1 className="text-[clamp(2rem,9vw,3.5rem)] leading-[1.05] font-bold tracking-[-0.035em] lg:text-[clamp(3rem,4.7vw,6rem)]">
            <span className="rise-line">
              <span>Laundry rapi,</span>
            </span>{" "}
            <span className="rise-line">
              <span style={{ "--i": 1 } as React.CSSProperties}>
                uang tidak bocor.
              </span>
            </span>
          </h1>
          <p className="mkt-body rise-text mt-6 max-w-[32rem]">
            Aplikasi kasir untuk laundry kiloan. Setiap order, nota, dan rupiah
            tercatat, dan pelanggan dikabari lewat WhatsApp saat cuciannya
            selesai.
          </p>
          <div
            className="rise mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            <TryButton />
            <a
              href="#cara-kerja"
              className="mkt-link flex h-11 items-center text-lg font-medium"
            >
              Lihat cara kerjanya
            </a>
          </div>
        </div>
      </div>
      <div className="bg-primary relative h-[600px] overflow-hidden lg:h-auto">
        <Link
          href="/masuk"
          prefetch={false}
          className="mkt-link mkt-x absolute top-4.5 right-0 z-10 hidden h-11 items-center font-medium text-white lg:flex"
        >
          Masuk
        </Link>
        <div
          data-drift
          className="absolute inset-x-0 top-12 mx-auto w-[min(82vw,390px)] lg:top-[12vh] lg:w-[min(32vw,440px)]"
        >
          <div className="bg-foreground overflow-hidden rounded-[40px] p-3">
            <div className="bg-background overflow-hidden rounded-[28px] pt-3">
              <div
                data-ui
                className="notif mx-3 rounded-2xl bg-emerald-100 p-4 text-[15px] leading-snug"
              >
                <p className="flex justify-between gap-2 font-bold">
                  Bersih Jaya Laundry
                  <span className="font-normal">WhatsApp</span>
                </p>
                <p className="mt-1">
                  Halo Siti, cucian Anda (LD-2612-0040) sudah selesai dan siap
                  diambil. Tagihan: Rp51.600.
                </p>
              </div>
              <Image
                src={statusImage}
                alt="Halaman status yang dibuka pelanggan: cucian siap diambil, lengkap dengan jam setiap tahap dan total Rp51.600"
                sizes="(min-width: 1024px) 420px, 82vw"
                preload
                className="h-auto w-full"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const PAPERS: {
  title: string;
  rows: [string, string][];
  place: string;
}[] = [
  {
    title: "Nota 118",
    rows: [
      ["Bu Siti", "4,3 kg"],
      ["Kilat", "51.600"],
      ["Belum bayar?", ""],
    ],
    place: "left-[2%] top-[4%] lg:-top-[22%] -rotate-8",
  },
  {
    title: "Nota 121",
    rows: [
      ["Budi", "5,5 kg"],
      ["Setrika", "38.500"],
    ],
    place: "left-[36%] top-[0%] lg:-top-[30%] rotate-5",
  },
  {
    title: "Nota 97",
    rows: [
      ["Dewi", "3,5 kg"],
      ["DP", "10.000"],
      ["Sisa", "14.500"],
    ],
    place: "right-[1%] top-[10%] lg:-top-[8%] rotate-12",
  },
  {
    title: "Nota ???",
    rows: [
      ["Bed cover", "1 pcs"],
      ["Atas nama", "?"],
    ],
    place: "left-[12%] top-[48%] lg:top-[38%] rotate-9",
  },
  {
    title: "Nota 104",
    rows: [
      ["Bu Rina", "3,5 kg"],
      ["Total", "24.500"],
      ["Dibayar ke", "?"],
    ],
    place: "left-[46%] top-[42%] lg:top-[34%] -rotate-6",
  },
  {
    title: "Nota 120",
    rows: [
      ["Bambang", "4 kg"],
      ["Total", "48.000"],
    ],
    place: "right-[3%] top-[56%] lg:top-[74%] -rotate-12",
  },
];

function Problem() {
  return (
    <section className="hold bg-slate-200">
      <div className="hold-inner mkt-x grid items-center gap-12 py-20 lg:grid-cols-12 lg:gap-6 lg:py-24">
        <div data-enter className="lg:col-span-5">
          <h2 className="mkt-h2">Nota hilang, uang ikut hilang</h2>
          <p className="mkt-body mt-6 max-w-[30rem]">
            Nota terselip di saku, tulisan luntur kena air, pembayaran dititip
            tanpa dicatat. Di akhir bulan, tidak ada yang tahu selisihnya dari
            mana.
          </p>
          <p className="mkt-body mt-4 max-w-[30rem]">
            Di LaundryKu, tumpukan itu menjadi satu layar: uang yang masuk,
            cucian yang masih dikerjakan, dan siapa yang belum bayar.
          </p>
        </div>
        <div data-stage className="relative lg:col-span-7">
          <Image
            data-dashboard
            src={dashboardImage}
            alt="Dasbor LaundryKu: grafik omzet 30 hari terakhir dan daftar layanan terlaris"
            sizes="(min-width: 1024px) 56vw, 92vw"
            className="h-auto w-full rounded-lg"
          />
          <div aria-hidden>
            {PAPERS.map((paper) => (
              <div
                key={paper.title}
                data-paper
                className={cn("absolute w-[34%] min-w-[118px]", paper.place)}
              >
                <Nota
                  title={paper.title}
                  rows={paper.rows}
                  className="px-3 pt-3 pb-6 text-[13px] leading-5 lg:px-5 lg:pt-5 lg:pb-8 lg:text-base lg:leading-7"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Feature({
  title,
  children,
  className,
  picture,
  field,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
  picture: React.ReactNode;
  field: string;
}) {
  return (
    <div className={className}>
      <div
        data-enter="picture"
        className={cn("relative overflow-hidden", field)}
      >
        {picture}
      </div>
      <div data-enter className="mt-6">
        <h3 className="mkt-h3">{title}</h3>
        <p className="mkt-body mt-2 max-w-[34rem]">{children}</p>
      </div>
    </div>
  );
}

function Features() {
  const phone = "mx-auto h-auto w-[min(76%,390px)] rounded-t-xl";
  return (
    <section id="fitur" className="mkt-x mkt-y">
      <h2 className="mkt-h2">Semua urusan nota, satu tempat</h2>
      <div className="mt-14 grid gap-x-6 gap-y-16 lg:mt-20 lg:grid-cols-12 lg:gap-y-24">
        <Feature
          className="lg:col-span-7"
          title="Harga dihitung sendiri"
          field="bg-blue-200 pt-14"
          picture={
            <Image
              src={orderImage}
              alt="Layar order baru: 3,5 kg Cuci Kering Setrika dan 1 Bed Cover, total Rp49.500"
              sizes="390px"
              className={phone}
            />
          }
        >
          Isi beratnya, totalnya langsung keluar dari daftar harga Anda. Bisa
          kiloan, satuan, meteran, atau per pasang, lengkap dengan diskon.
        </Feature>
        <Feature
          className="lg:col-span-5 lg:mt-40"
          title="Pelanggan dikabari sendiri"
          field="bg-emerald-100 flex flex-col justify-end gap-3 p-5 h-[460px] md:p-8 lg:h-[560px]"
          picture={
            <>
              <Bubble time="26 Des, 08.41">
                Halo Rina, cucian Anda sudah kami terima di Bersih Jaya Laundry.
                Nota LD-2612-0052, 3,5 kg Cuci Kering Setrika, total Rp24.500.
              </Bubble>
              <Bubble time="27 Des, 16.10">
                Halo Rina, cucian Anda (LD-2612-0052) sudah selesai dan siap
                diambil. Tagihan: Rp24.500.
              </Bubble>
              <Bubble time="27 Des, 18.32">
                Terima kasih Rina, pembayaran Rp24.500 untuk nota LD-2612-0052
                sudah kami terima.
              </Bubble>
            </>
          }
        >
          Pesan diterima, siap diambil, dan lunas terkirim dari nomor laundry
          Anda. Isinya bisa Anda ubah, dan pelanggan mendapat tautan untuk cek
          status cuciannya.
        </Feature>
        <Feature
          className="lg:col-span-5"
          title="Piutang tidak terlupa"
          field="bg-slate-200 pt-14 h-[460px] lg:h-[560px]"
          picture={
            <Image
              src={debtImage}
              alt="Daftar piutang: enam order belum dibayar senilai Rp217.100"
              sizes="390px"
              className={phone}
            />
          }
        >
          Siapa yang belum bayar, berapa, dan sejak kapan, ada di satu daftar.
          Yang paling lama tampil paling atas, jadi jelas siapa yang ditagih
          dulu.
        </Feature>
        <Feature
          className="lg:col-span-7 lg:mt-40"
          title="Setiap rupiah ada penerimanya"
          field="bg-primary pt-14 h-[460px] lg:h-[640px]"
          picture={
            <Image
              src={reportImage}
              alt="Laporan bulan ini: uang diterima per metode dan per penerima"
              sizes="390px"
              className={phone}
            />
          }
        >
          Tunai, QRIS, dan transfer tercatat dengan jam dan nama yang
          menerimanya. Kasir tidak bisa melihat omzet atau menghapus pembayaran.
          Rincian per kasir ada di paket Pro.
        </Feature>
        <div className="grid items-end gap-8 bg-slate-200 px-5 pt-10 md:grid-cols-2 md:px-14 lg:col-span-12">
          <div data-enter className="self-center md:pb-10">
            <h3 className="mkt-h3">Nota siap cetak atau kirim</h3>
            <p className="mkt-body mt-2 max-w-[32rem]">
              Cetak di kertas 58 mm, unduh PDF, atau kirim lewat WhatsApp. Di
              bagian bawah ada QR supaya pelanggan bisa cek status cuciannya.
            </p>
          </div>
          <div data-enter="picture">
            <Image
              src={receiptImage}
              alt="Nota 58 mm berisi nama laundry, kode nota, layanan, dan total"
              sizes="330px"
              className="mx-auto h-auto w-[min(86%,330px)]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function Bubble({
  time,
  children,
}: {
  time: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-ui
      className="max-w-[440px] rounded-2xl bg-white p-4 text-[15px] lg:p-5 lg:text-base"
    >
      <p>{children}</p>
      <p className="text-status-received mt-1 text-right text-[13px]">{time}</p>
    </div>
  );
}

const COMPARISON = [
  [
    "Nota",
    "Di buku, bisa hilang atau basah",
    "Tersimpan, bisa dicari dan dicetak ulang",
  ],
  [
    "Hitung harga",
    "Pakai kalkulator setiap order",
    "Otomatis dari daftar harga",
  ],
  [
    "Kabar ke pelanggan",
    "Diketik satu per satu",
    "WhatsApp terkirim saat status berubah",
  ],
  [
    "Uang masuk",
    "Dicocokkan malam hari",
    "Tercatat jam, metode, dan penerimanya",
  ],
  [
    "Yang belum bayar",
    "Dicari di tumpukan nota",
    "Satu daftar, dari yang paling lama",
  ],
  ["Omzet", "Dijumlah di akhir bulan", "Terlihat kapan saja dari HP"],
] as const;

function Comparison() {
  return (
    <section className="mkt-x mkt-y bg-blue-100">
      <h2 className="mkt-h2">Cara manual dan LaundryKu</h2>
      <div className="mt-12 lg:mt-16">
        <table className="mkt-body w-full border-separate border-spacing-0 text-left">
          <thead className="max-md:sr-only">
            <tr>
              <th scope="col" className="w-[22%] pb-4 font-medium">
                Urusan
              </th>
              <th scope="col" className="w-[34%] pb-4 font-medium">
                Cara manual
              </th>
              <th
                scope="col"
                className="bg-primary rounded-t-xl px-7 pt-6 pb-4 text-xl font-bold text-white"
              >
                LaundryKu
              </th>
            </tr>
          </thead>
          <tbody>
            {COMPARISON.map(([topic, manual, app], i) => (
              <tr key={topic} className="max-md:mb-4 max-md:block">
                <th
                  scope="row"
                  className="font-bold max-md:block max-md:pb-1 md:py-5"
                >
                  {topic}
                </th>
                <td className="max-md:block max-md:pb-3 md:py-5 md:pr-6">
                  {manual}
                </td>
                <td
                  className={cn(
                    "md:bg-primary font-medium max-md:block max-md:rounded-lg max-md:bg-white max-md:px-5 max-md:py-4 md:px-7 md:py-5 md:text-white",
                    i === COMPARISON.length - 1 && "md:rounded-b-xl",
                  )}
                >
                  {app}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Pricing({
  plans,
}: {
  plans: Awaited<ReturnType<typeof publicPlans>>;
}) {
  return (
    <section id="harga">
      <div className="mkt-x grid gap-6 pt-24 pb-12 lg:grid-cols-12 lg:pt-40 lg:pb-16">
        <h2 className="mkt-h2 lg:col-span-7">Lebih murah dari selisihnya</h2>
        <p className="mkt-body max-w-[32rem] lg:col-span-5">
          Mulai dengan 30 hari gratis berisi semua fitur. Setelah itu pilih
          paket, bayar lewat transfer atau QRIS. Bayar setahun cukup{" "}
          {paidMonths(12)} bulan.
        </p>
      </div>
      <div className="grid lg:grid-cols-[5fr_7fr]">
        {plans.map((plan, i) => {
          const featured = i > 0 && i === plans.length - 1;
          return (
            <div
              key={plan.code}
              data-enter
              className={cn(
                "mkt-x flex flex-col items-start py-14 lg:py-20",
                featured ? "bg-primary text-white" : "bg-slate-200",
              )}
            >
              <h3 className="mkt-h3">{plan.name}</h3>
              <p className="mt-4">
                <span
                  className={cn(
                    "block text-[15vw] leading-none font-bold tracking-[-0.045em] tabular-nums md:text-[11vw]",
                    featured ? "lg:text-[7.6vw]" : "lg:text-[5.6vw]",
                  )}
                >
                  {formatRupiah(plan.priceMonthly)}
                </span>
                <span className="mkt-body mt-3 block">
                  per bulan, atau{" "}
                  {formatRupiah(subscriptionPrice(plan.priceMonthly, 12))}{" "}
                  setahun
                </span>
              </p>
              <ul className="mkt-body mt-8 mb-10 space-y-2">
                {i === 0 ? (
                  <>
                    <li>Order, pelanggan, dan nota tanpa batas</li>
                    <li>WhatsApp otomatis ke pelanggan</li>
                    <li>Total omzet, piutang, dan daftar transaksi</li>
                  </>
                ) : (
                  <li>Semua isi paket {plans[i - 1]?.name}</li>
                )}
                <li>
                  {plan.maxCashiers === null
                    ? "Akun kasir tanpa batas"
                    : `${plan.maxCashiers} akun kasir`}
                </li>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <TryButton
                className={cn(
                  "mt-auto",
                  featured && "text-primary bg-white hover:bg-blue-100",
                )}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

const FAQ = [
  [
    "Apakah harus bayar di awal?",
    "Tidak. Daftar, lalu pakai 30 hari dengan semua fitur Pro. Kami tidak meminta kartu atau rekening.",
  ],
  [
    "Apa yang terjadi setelah 30 hari?",
    "Pilih paket dan unggah bukti transfer. Jika terlewat, ada tenggang 3 hari, lalu aplikasi hanya bisa dibaca sampai langganan dibayar. Data Anda tidak dihapus.",
  ],
  [
    "WhatsApp dikirim dari nomor siapa?",
    "Dari nomor laundry Anda sendiri, lewat layanan Fonnte. Anda perlu punya akun Fonnte, dan biayanya dibayar langsung ke mereka. Tanpa Fonnte, order, nota, dan laporan tetap jalan.",
  ],
  [
    "Perlu komputer atau printer?",
    "Tidak wajib. LaundryKu dibuka dari browser di HP. Jika ingin nota kertas, ukurannya sudah pas untuk printer 58 mm.",
  ],
  [
    "Apakah kasir bisa melihat omzet?",
    "Tidak. Kasir hanya mengurus order, pelanggan, dan pembayaran. Omzet, laporan, dan harga hanya bisa dibuka pemilik.",
  ],
  [
    "Apakah laundry lain bisa melihat data saya?",
    "Tidak. Data setiap laundry dipisahkan, dan pelanggan hanya bisa membuka status cuciannya sendiri lewat tautan acak.",
  ],
  [
    "Bisa dipakai tanpa internet?",
    "Belum. LaundryKu membutuhkan koneksi internet supaya catatan pemilik dan kasir selalu sama.",
  ],
] as const;

function Faq() {
  return (
    <section
      id="tanya-jawab"
      className="mkt-x mkt-y grid gap-10 lg:grid-cols-12 lg:gap-6"
    >
      <h2 className="mkt-h2 self-start lg:sticky lg:top-24 lg:col-span-4">
        Yang sering ditanyakan
      </h2>
      <div data-enter className="faq space-y-2 lg:col-span-8">
        {FAQ.map(([question, answer], i) => (
          <details
            key={question}
            name="tanya"
            open={i === 0}
            className="open:bg-primary rounded-lg bg-slate-200 open:text-white"
          >
            <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-5 py-4 text-lg font-semibold md:px-6 md:text-xl">
              {question}
              <span className="faq-plus relative size-5 shrink-0" aria-hidden />
            </summary>
            <p className="faq-answer mkt-body max-w-[60ch] px-5 pb-7 md:px-6">
              {answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function Closing({ support }: { support: string | null }) {
  const links = [...NAV, ["/masuk", "Masuk"], ["/daftar", "Daftar"]] as const;
  return (
    <footer className="mkt bg-foreground overflow-hidden text-white">
      <div className="mkt-x grid gap-12 pt-24 pb-16 lg:grid-cols-12 lg:pt-36">
        <div data-enter className="lg:col-span-8">
          <h2 className="mkt-h2">Order pertama bisa hari ini</h2>
          <p className="mkt-body mt-5 max-w-[32rem]">
            Isi profil laundry, tentukan harga, lalu langsung terima cucian.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <TryButton />
            {support && (
              <a
                href={support}
                target="_blank"
                rel="noreferrer"
                className="mkt-link flex h-11 items-center text-lg font-medium"
              >
                Tanya lewat WhatsApp
              </a>
            )}
          </div>
        </div>
        <nav
          aria-label="Kaki halaman"
          className="lg:col-span-3 lg:col-start-10"
        >
          <ul className="grid grid-cols-2 gap-x-6 lg:grid-cols-1">
            {links.map(([href, label]) => (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={false}
                  className="mkt-link flex h-11 items-center text-lg"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p
        aria-hidden
        data-wordmark
        className="mkt-x pb-[2vw] text-[18.5vw] leading-[1.2] font-bold tracking-[-0.055em] whitespace-nowrap"
      >
        LaundryKu
      </p>
    </footer>
  );
}
