import Image from "next/image";
import type { CSSProperties } from "react";
import room from "./images/foto-ruang-laundry.webp";
import { CtaLink } from "./parts";

const order = (i: number) => ({ "--i": i }) as CSSProperties;

/** Foto yang sama dilanjutkan di bagian Masalah: di sini sisi kanannya, di sana sisi kirinya. */
export function Hero() {
  return (
    <section
      data-hero
      className="relative flex flex-col overflow-hidden bg-[var(--mist)] lg:min-h-[max(100svh,640px)] lg:justify-center"
    >
      <div className="mkt-x relative z-10 pt-28 lg:pt-20 lg:pb-24">
        <h1 className="mkt-h1">
          <span className="rise-line">
            <span>Kelola Laundry</span>
          </span>{" "}
          <span className="rise-line">
            <span style={order(1)}>Kiloan</span>
          </span>{" "}
          <span className="rise-line">
            <span style={order(2)} className="text-primary relative w-fit">
              Tanpa Ribet.
              <svg
                viewBox="0 0 300 18"
                preserveAspectRatio="none"
                aria-hidden
                className="absolute bottom-[-0.2em] left-[43%] h-[0.16em] w-[62%] overflow-visible"
              >
                <path
                  d="M2 7C80 1 190 1 298 15"
                  pathLength={1}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className="hero-stroke"
                />
              </svg>
            </span>
          </span>
        </h1>
        <p className="mkt-body rise-text mt-6 max-w-[30rem] lg:mt-8">
          Satu aplikasi untuk transaksi, pencatatan keuangan, dan operasional
          laundry. Bisa diakses kapan saja lewat browser, di HP maupun laptop.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5 sm:gap-3">
          <div className="rise" style={order(1)}>
            <CtaLink href="/daftar">Mulai Sekarang</CtaLink>
          </div>
          <div className="rise" style={order(2.5)}>
            <CtaLink
              href="#fitur"
              tone="outline"
              className="max-sm:[&>svg]:hidden"
            >
              Lihat Demo
            </CtaLink>
          </div>
        </div>
      </div>
      <div
        data-hero-photo
        className="hero-photo relative mt-2 h-[52svh] min-h-[340px] lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:h-auto lg:w-[70%]"
      >
        <Image
          src={room}
          alt="Keranjang berisi handuk biru dan putih di meja ruang laundry, dengan mesin cuci di belakangnya"
          fill
          preload
          fetchPriority="high"
          sizes="(min-width: 1024px) 110vw, 130vw"
          className="hero-zoom object-cover object-[88%_50%] lg:object-right"
        />
      </div>
    </section>
  );
}
