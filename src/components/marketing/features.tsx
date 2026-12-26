import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import dashboardImage from "./images/dasbor.webp";
import towelImage from "./images/foto-handuk-label.webp";
import printerImage from "./images/foto-printer-nota.webp";
import roomImage from "./images/foto-ruang-laundry.webp";
import orderFormImage from "./images/hitung.webp";
import reportImage from "./images/laporan-lebar.webp";
import ordersImage from "./images/order.webp";
import debtImage from "./images/piutang.webp";
import statusImage from "./images/status.webp";
import { MaskedLines } from "./parts";

const PHOTO_SIZES = "(min-width: 1024px) 110vw, 160vw";

function Photo({
  src,
  alt = "",
  className,
}: {
  src: StaticImageData;
  alt?: string;
  className?: string;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={PHOTO_SIZES}
      className={cn("object-cover", className)}
    />
  );
}

function Phone({
  src,
  alt,
  className,
}: {
  src: StaticImageData;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("mkt-phone", className)}>
      <Image
        src={src}
        alt={alt}
        sizes="(min-width: 1024px) 360px, 60vw"
        className="h-auto w-full rounded-[1.6rem]"
      />
    </div>
  );
}

function Laptop({
  src,
  alt,
  className,
}: {
  src: StaticImageData;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn("mkt-screen", className)}>
      <Image
        src={src}
        alt={alt}
        sizes="(min-width: 1024px) 62vw, 130vw"
        className="h-auto w-full rounded-lg"
      />
    </div>
  );
}

const FEATURES: { title: string; text: string; visual: ReactNode }[] = [
  {
    title: "Kasir & Transaksi",
    text: "Pilih layanan, isi beratnya, dan totalnya langsung keluar dari daftar harga Anda. Nota bisa dicetak di kertas 58 mm atau dikirim lewat WhatsApp.",
    visual: (
      <Photo
        src={printerImage}
        alt="Printer struk mencetak nota LaundryKu di samping tumpukan handuk"
        className="object-[72%_50%]"
      />
    ),
  },
  {
    title: "Pembukuan",
    text: "Setiap pembayaran tunai, QRIS, dan transfer tercatat dengan jam dan penerimanya. Yang belum bayar terkumpul di satu daftar, dari yang paling lama.",
    visual: (
      <div className="bg-primary absolute inset-0">
        <Phone
          src={debtImage}
          alt="Daftar piutang di LaundryKu: lima order belum dibayar"
          className="absolute top-[12%] left-1/2 w-[62%] max-w-[380px] -translate-x-1/2 lg:top-[16%]"
        />
      </div>
    ),
  },
  {
    title: "Manajemen Pesanan",
    text: "Pantau cucian dari diterima, dicuci, disetrika, sampai diambil. Pelanggan bisa mengecek statusnya sendiri lewat tautan, tanpa perlu bertanya.",
    visual: (
      <>
        <Photo src={towelImage} className="object-[30%_50%]" />
        <Phone
          src={ordersImage}
          alt="Daftar order dengan status diterima, dicuci, dan disetrika"
          className="absolute top-[8%] left-[7%] w-[50%] max-w-[340px] lg:top-[14%] lg:left-[10%]"
        />
        <Phone
          src={statusImage}
          alt="Halaman status yang dibuka pelanggan: cucian sedang disetrika"
          className="absolute top-[26%] right-[6%] w-[46%] max-w-[310px] lg:top-[32%] lg:right-[9%]"
        />
      </>
    ),
  },
  {
    title: "Laporan Bisnis",
    text: "Lihat uang masuk per hari, minggu, atau bulan. Paket Pro menambahkan rincian per kasir serta unduhan PDF dan Excel.",
    visual: (
      <div className="absolute inset-0 bg-blue-300">
        <Laptop
          src={reportImage}
          alt="Laporan bulan ini: uang diterima per metode dan per penerima"
          className="absolute top-[14%] left-[8%] w-[150%] lg:top-[17%] lg:left-[9%] lg:w-[128%]"
        />
      </div>
    ),
  },
  {
    title: "Akses Fleksibel",
    text: "Buka dari browser di HP atau laptop, tanpa memasang aplikasi. Pemilik dan kasir melihat catatan yang sama.",
    visual: (
      <>
        <Photo src={roomImage} className="object-[96%_50%]" />
        <Laptop
          src={dashboardImage}
          alt="Beranda LaundryKu di laptop: uang masuk, jumlah cucian per tahap, dan yang perlu ditangani"
          className="absolute top-[12%] left-[5%] w-[108%] lg:top-[18%] lg:left-[8%] lg:w-[100%]"
        />
        <Phone
          src={orderFormImage}
          alt="Order baru di HP: 3,5 kg Cuci Kering Setrika dan 1 Bed Cover, total Rp49.500"
          className="absolute top-[30%] left-[10%] w-[42%] max-w-[270px] lg:top-[42%]"
        />
      </>
    ),
  },
];

/**
 * Di layar lebar bagian ini berhenti sebentar dan isinya berganti mengikuti gulir (`data-pinned`
 * dipasang motion.tsx). Tanpa skrip, di HP, dan di tablet, kelimanya tersusun ke bawah.
 */
export function Features() {
  return (
    <section
      id="fitur"
      data-features
      className="feat bg-[var(--mist)]"
      style={{ "--count": FEATURES.length } as React.CSSProperties}
    >
      <div className="feat-stage mkt-x">
        <MaskedLines
          className="feat-heading"
          lines={["Solusi Lengkap", "untuk Operasional", "Laundry Anda."]}
        />
        <ol className="feat-list">
          {FEATURES.map(({ title, text, visual }) => (
            <li key={title} data-feature className="feat-item">
              <div data-feature-text className="feat-text">
                <h3 className="mkt-h3 text-primary">{title}</h3>
                <p className="mkt-body mt-3 max-w-[30rem]">{text}</p>
              </div>
              <div data-feature-visual className="feat-visual">
                <div data-feature-inner className="absolute inset-0">
                  {visual}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <div aria-hidden className="feat-progress">
          {FEATURES.map(({ title }) => (
            <span
              key={title}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-blue-200"
            >
              <span
                data-feature-bar
                className="bg-primary block h-full origin-left scale-x-0 rounded-full"
              />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
