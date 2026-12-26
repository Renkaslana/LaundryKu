import Image from "next/image";
import Link from "next/link";
import { Wordmark } from "@/components/wordmark";
import towelImage from "./images/foto-handuk-label.webp";
import { CtaLink, MaskedLines } from "./parts";

export function Closing() {
  return (
    <section
      data-closing
      className="relative isolate overflow-hidden bg-[var(--navy)] text-white"
    >
      <div
        data-closing-photo
        className="absolute inset-x-0 bottom-0 -z-10 h-[56%] lg:h-full"
      >
        <div data-closing-inner className="absolute inset-0">
          <Image
            src={towelImage}
            alt="Handuk biru dengan label kain berlogo LaundryKu"
            fill
            sizes="(min-width: 1024px) 160vw, 240vw"
            className="object-cover object-[78%_50%] lg:object-[72%_50%]"
          />
        </div>
        <div aria-hidden className="closing-shade absolute inset-0" />
      </div>
      <div className="mkt-x flex min-h-[max(92svh,660px)] flex-col justify-start pt-28 pb-24 lg:justify-center lg:pt-24">
        <MaskedLines
          lines={[
            "Saatnya mengelola",
            "laundry dengan cara",
            "yang lebih baik.",
          ]}
        />
        <p data-closing-text className="mkt-body mt-6 max-w-[28rem]">
          Daftar mudah, langsung gunakan, dan rasakan manfaatnya.
        </p>
        <div data-closing-cta className="mt-9">
          <CtaLink href="/daftar" tone="light">
            Mulai Sekarang
          </CtaLink>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter({
  items,
  support,
}: {
  items: (readonly [href: string, label: string])[];
  support: string | null;
}) {
  return (
    <footer className="mkt-x flex flex-col gap-x-10 gap-y-6 bg-[var(--navy)] pt-6 pb-10 text-white lg:flex-row lg:items-center">
      <div>
        <Wordmark inverted className="text-xl" />
        <p className="mt-2 text-blue-100">
          Solusi digital untuk usaha laundry Anda
        </p>
      </div>
      <nav
        aria-label="Kaki halaman"
        className="flex flex-wrap gap-x-7 lg:ml-auto"
      >
        {items.map(([href, label]) => (
          <a key={href} href={href} className="mkt-link">
            {label}
          </a>
        ))}
        <Link href="/masuk" prefetch={false} className="mkt-link">
          Masuk
        </Link>
        {support && (
          <a
            href={support}
            target="_blank"
            rel="noreferrer"
            className="mkt-link"
          >
            Kontak
          </a>
        )}
      </nav>
      <p className="text-blue-100">© {new Date().getFullYear()} LaundryKu</p>
    </footer>
  );
}
