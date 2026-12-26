import Image from "next/image";
import { cn } from "@/lib/utils";
import registerImage from "./images/daftar.webp";
import orderFormImage from "./images/hitung.webp";
import reportImage from "./images/laporan.webp";
import { MaskedLines } from "./parts";

const STEPS = [
  {
    title: "Daftarkan usaha laundry.",
    image: registerImage,
    alt: "Formulir pendaftaran laundry",
    field: "bg-blue-200",
    place: "",
  },
  {
    title: "Masukkan transaksi pelanggan.",
    image: orderFormImage,
    alt: "Layar order baru dengan total Rp49.500",
    field: "bg-primary",
    place: "lg:mt-28",
  },
  {
    title: "Pantau laporan bisnis secara otomatis.",
    image: reportImage,
    alt: "Laporan uang diterima bulan ini",
    field: "bg-[var(--navy)]",
    place: "lg:mt-56",
  },
];

export function HowItWorks() {
  return (
    <section
      id="cara-kerja"
      data-how
      className="mkt-x mkt-y relative overflow-hidden rounded-t-[2.5rem] bg-white lg:rounded-t-[4rem]"
    >
      <MaskedLines
        lines={["Mulai kelola", "bisnis laundry dalam", "tiga langkah."]}
      />
      <div className="relative mt-14 lg:mt-20">
        <div
          aria-hidden
          className="absolute top-0 bottom-0 left-0 w-1.5 overflow-hidden rounded-full bg-blue-100 lg:right-0 lg:bottom-auto lg:h-1.5 lg:w-auto"
        >
          <div
            data-how-line
            className="bg-primary size-full origin-top rounded-full lg:origin-left"
          />
        </div>
        <ol className="grid gap-16 pl-8 lg:grid-cols-3 lg:gap-6 lg:pt-12 lg:pl-0">
          {STEPS.map(({ title, image, alt, field, place }, i) => (
            <li key={title} data-step className={place}>
              <span
                data-step-number
                aria-hidden
                className="text-primary block origin-bottom-left text-[clamp(5rem,11vw,11rem)] leading-[0.85] font-bold tracking-[-0.06em] tabular-nums"
              >
                0{i + 1}
              </span>
              <h3 className="mkt-h3 mt-5 max-w-[16em] lg:min-h-[2.4em]">
                {title}
              </h3>
              <div
                data-step-visual
                className={cn(
                  "relative mt-7 h-[380px] overflow-hidden rounded-[1.75rem] lg:h-[400px]",
                  field,
                )}
              >
                <Image
                  src={image}
                  alt={alt}
                  sizes="(min-width: 1024px) 320px, 70vw"
                  className="absolute top-10 left-1/2 h-auto w-[76%] max-w-[320px] -translate-x-1/2 rounded-2xl"
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
