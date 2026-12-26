import Image from "next/image";
import Link from "next/link";
import { LogoMark } from "@/components/wordmark";
import studio from "./images/foto-studio-laundry.webp";

/** Batas melengkungnya bagian dari panel ini, jadi tetap diam saat form yang panjang digulir. */
export function PhotoPanel() {
  return (
    <div className="bg-sidebar relative isolate h-48 text-white md:sticky md:top-0 md:h-dvh">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <Image
          src={studio}
          alt=""
          fill
          preload
          fetchPriority="high"
          sizes="(min-width: 768px) 150vh, 100vw"
          className="object-cover object-[50%_72%] md:object-[20%_50%]"
        />
        <div className="from-foreground/75 via-foreground/35 absolute inset-0 bg-linear-to-r to-transparent md:bg-linear-to-b md:via-transparent" />
      </div>
      <svg
        viewBox="0 0 150 941"
        preserveAspectRatio="none"
        aria-hidden
        className="text-background absolute inset-y-0 -right-px hidden h-full w-[9vw] md:block"
      >
        <path
          d="M150 0C100 70 75 170 75 270C75 380 93 450 92 560C91 700 50 850 0 941H151V0Z"
          fill="currentColor"
        />
      </svg>
      <svg
        viewBox="0 0 390 40"
        preserveAspectRatio="none"
        aria-hidden
        className="text-background absolute inset-x-0 -bottom-px h-9 w-full md:hidden"
      >
        <path
          d="M0 14C70 40 130 38 205 22C280 6 340 4 390 20V41H0Z"
          fill="currentColor"
        />
      </svg>
      <div className="flex h-full flex-col px-4 pt-4 sm:px-8 md:pt-8 lg:px-14 lg:pt-12">
        <Link
          href="/"
          className="flex min-h-11 w-fit items-center gap-2.5 rounded-lg text-xl font-bold tracking-tight outline-none focus-visible:ring-[3px] focus-visible:ring-white/70 lg:text-2xl"
        >
          <LogoMark className="h-7 w-8 lg:h-8 lg:w-10" />
          LaundryKu
        </Link>
        <p className="mt-2 text-xl leading-tight font-bold tracking-[-0.03em] md:mt-10 md:max-w-[80%] md:text-3xl md:text-balance lg:mt-12 lg:max-w-none lg:text-[clamp(2.25rem,3.4vw,4rem)] lg:leading-[1.05]">
          Laundry Lebih Mudah, <br className="md:hidden lg:inline" />
          Bisnis Lebih Teratur.
        </p>
        <p className="mt-4 hidden max-w-[75%] md:block lg:text-lg">
          Semua urusan laundry, dalam satu tempat.
        </p>
      </div>
    </div>
  );
}
