import Image from "next/image";
import room from "./images/foto-ruang-laundry.webp";
import { MaskedLines } from "./parts";

const PROBLEMS = [
  "Sulit mengetahui keuntungan sebenarnya.",
  "Nota dan riwayat transaksi berantakan.",
  "Sulit memantau status pesanan pelanggan.",
  "Rekap pemasukan memakan banyak waktu.",
];

export function Problem() {
  return (
    <section
      data-problem
      className="relative isolate -mt-10 overflow-hidden rounded-t-[2.5rem] bg-white lg:-mt-16 lg:rounded-t-[4rem]"
    >
      <div
        data-tint
        aria-hidden
        className="absolute inset-0 -z-10 bg-[var(--mist)]"
      />
      <div className="mkt-x mkt-y grid gap-12 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7 lg:col-start-6 lg:row-start-1">
          <MaskedLines
            lines={["Masih mencatat", "transaksi laundry", "secara manual?"]}
          />
          <p className="mkt-body mt-6 max-w-[30rem]">
            Cara manual sering membuat pengelolaan usaha laundry jadi tidak
            efisien.
          </p>
        </div>
        <div className="lg:col-span-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div
            data-reveal
            className="relative -ml-[var(--gutter)] h-[340px] overflow-hidden rounded-r-[2rem] md:h-[440px] lg:h-full lg:min-h-[680px]"
          >
            <div
              data-parallax
              className="absolute -inset-y-[8%] left-0 w-[170%] md:w-[190%] lg:w-full"
            >
              <Image
                src={room}
                alt="Handuk biru dan putih terlipat rapi di dekat jendela"
                fill
                sizes="(min-width: 1024px) 90vw, 140vw"
                className="object-cover object-[4%_50%]"
              />
            </div>
          </div>
        </div>
        <ul className="space-y-7 lg:col-span-7 lg:col-start-6 lg:mt-16 lg:space-y-10">
          {PROBLEMS.map((problem, i) => (
            <li
              key={problem}
              data-pain
              className="mkt-statement lg:ml-[calc(var(--i)*2.6vw)]"
              style={{ "--i": i } as React.CSSProperties}
            >
              {problem}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
